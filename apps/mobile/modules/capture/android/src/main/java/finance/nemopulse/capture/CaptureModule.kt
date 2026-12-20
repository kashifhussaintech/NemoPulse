package finance.nemopulse.capture

import android.content.Context
import android.graphics.BitmapFactory
import android.media.AudioFormat
import android.media.AudioRecord
import android.media.MediaRecorder
import android.net.Uri
import android.os.SystemClock
import com.google.android.gms.tasks.Tasks
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import com.tom_roush.pdfbox.android.PDFBoxResourceLoader
import com.tom_roush.pdfbox.pdmodel.PDDocument
import com.tom_roush.pdfbox.text.PDFTextStripper
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import org.json.JSONObject
import org.vosk.Model
import org.vosk.Recognizer
import java.io.File
import java.util.concurrent.TimeUnit
import java.util.zip.ZipInputStream

class CaptureModule : Module() {
  private val context: Context get() = requireNotNull(appContext.reactContext)
  private fun cached(uri: String, limit: Long): File {
    val f = File(requireNotNull(Uri.parse(uri).path)).canonicalFile
    require(f.path.startsWith(context.cacheDir.canonicalPath + "/") && f.length() in 1L..limit)
    return f
  }

  override fun definition() = ModuleDefinition {
    Name("NemoCapture")
    AsyncFunction("pdf") { uri: String ->
      PDFBoxResourceLoader.init(context)
      PDDocument.load(cached(uri, 8000000L)).use { doc ->
        require(!doc.isEncrypted && doc.numberOfPages in 1..25)
        val reader = PDFTextStripper()
        reader.sortByPosition = true
        reader.getText(doc).also { require(it.length <= 400000) }
      }
    }
    AsyncFunction("ocr") { uri: String ->
      val f = cached(uri, 15000000L)
      val opt = BitmapFactory.Options().apply { inJustDecodeBounds = true }
      BitmapFactory.decodeFile(f.path, opt)
      require(opt.outHeight.toLong() * opt.outWidth in 1L..50000000L)
      val client = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
      try {
        val image = InputImage.fromFilePath(context, Uri.fromFile(f))
        Tasks.await(client.process(image), 25, TimeUnit.SECONDS).text
      } finally { client.close() }
    }
    AsyncFunction("prepare") { unpack() }
    AsyncFunction("listen") { transcribe() }
  }

  private val modelDir get() = File(context.filesDir, "voice-04")
  @Synchronized private fun unpack(): Boolean {
    val done = File(modelDir, "ready")
    if (done.exists()) return true
    ZipInputStream(context.assets.open("en-in.zip")).use { zip ->
      while (true) {
        val entry = zip.nextEntry ?: break
        if (!entry.isDirectory) {
          val file = File(modelDir, entry.name.substringAfter('/')).canonicalFile
          require(file.path.startsWith(modelDir.canonicalPath + "/"))
          file.parentFile?.mkdirs()
          file.outputStream().use { zip.copyTo(it) }
        }
      }
    }
    return done.createNewFile()
  }

  @android.annotation.SuppressLint("MissingPermission")
  private fun transcribe(): String {
    val mono = AudioFormat.CHANNEL_IN_MONO
    val pcm = AudioFormat.ENCODING_PCM_16BIT
    val bytes = AudioRecord.getMinBufferSize(16000, mono, pcm)
    require(bytes > 0)
    val mic = AudioRecord(MediaRecorder.AudioSource.MIC, 16000, mono, pcm, maxOf(bytes * 2, 16000))
    val samples = ShortArray(16000 * 7)
    var count = 0
    try {
      mic.startRecording()
      val start = SystemClock.elapsedRealtime()
      while (count < samples.size && SystemClock.elapsedRealtime() - start < 8500) {
        val n = mic.read(samples, count, minOf(3200, samples.size - count))
        require(n > 0)
        count += n
      }
    } finally { mic.release() }
    return Model(modelDir.absolutePath).use { model ->
      Recognizer(model, 16000f).use { recognizer ->
        recognizer.acceptWaveForm(samples, count)
        JSONObject(recognizer.finalResult).optString("text")
      }
    }
  }
}
