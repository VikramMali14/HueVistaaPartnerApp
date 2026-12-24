import { StyleSheet, View } from "react-native";

import { messageFor } from "@/api/errors";
import { t } from "@/i18n";
import type { Hue } from "@/theme";

import { Button } from "./Button";
import type { IconName } from "./Icon";
import { IconTile } from "./IconTile";
import { Text } from "./Text";

export interface EmptyStateProps {
  icon?: IconName;
  /** The colour of the part of the app that is empty. */
  hue?: Hue;
  title: string;
  /** One sentence: what this place is for. */
  body?: string;
  /** The one action that fills it. */
  actionLabel?: string;
  onAction?: () => void;
}

/** What an empty place is for, and the one thing that fills it. */
export function EmptyState({ icon = "empty", hue = "points", title, body, actionLabel, onAction }: EmptyStateProps) {
  return (
    <View style={styles.center}>
      <IconTile icon={icon} hue={hue} size={84} />
      <Text variant="title3" align="center">
        {title}
      </Text>
      {body ? (
        <Text tone="soft" align="center">
          {body}
        </Text>
      ) : null}
      {actionLabel && onAction ? (
        <View style={styles.action}>
          <Button label={actionLabel} onPress={onAction} block={false} />
        </View>
      ) : null}
    </View>
  );
}

export interface ErrorStateProps {
  /** The failure — turned into a plain sentence (never a raw message or status code). */
  error?: unknown;
  /** Overrides the sentence worked out from `error`. */
  message?: string;
  onRetry?: () => void;
  onHelp?: () => void;
}

/** What went wrong in plain words, Retry, and a way to get help. */
export function ErrorState({ error, message, onRetry, onHelp }: ErrorStateProps) {
  return (
    <View style={styles.center} accessibilityLiveRegion="polite">
      <IconTile icon="cloud-off" size={72} />
      <Text align="center">{message ?? messageFor(error)}</Text>
      <View style={styles.actions}>
        {onRetry ? <Button label={t("common.retry")} onPress={onRetry} block={false} /> : null}
        {onHelp ? <Button label={t("common.getHelp")} onPress={onHelp} variant="ghost" block={false} /> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 14, padding: 24 },
  action: { alignItems: "center", marginTop: 4 },
  actions: { flexDirection: "row", gap: 8, marginTop: 4 },
});
