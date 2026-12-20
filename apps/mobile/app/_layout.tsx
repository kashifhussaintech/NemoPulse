import React from "react";
import { Stack, ErrorBoundaryProps } from "expo-router";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { Book } from "../src/db/state";
import { Button, Page, T } from "../src/components/ui";
import "../src/services/reminders";
export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
  return (
    <SafeAreaProvider>
      <Page title="Let’s reopen NemoPulse">
        <T>
          Something interrupted this screen. Reload your saved ledger to
          continue.
        </T>
        <Button label="Reset screen" on={retry} />
      </Page>
    </SafeAreaProvider>
  );
}
export default function Root() {
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <Book>
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="onboarding" options={{ presentation: "modal" }} />
        </Stack>
      </Book>
    </SafeAreaProvider>
  );
}
