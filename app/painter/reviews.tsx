import { useQuery } from "@tanstack/react-query";
import { StyleSheet, View } from "react-native";

import { painterApi, type OwnReview } from "@/api/endpoints/painter";
import { keys } from "@/api/query-keys";
import { Banner, Card, ColourScreen, EmptyState, ErrorState, Icon, Skeleton, Text } from "@/components/ui";
import { t } from "@/i18n";
import { formatServerDate } from "@/lib/dates";
import { usePullToRefresh } from "@/lib/use-pull-to-refresh";
import { useTheme } from "@/theme";

/**
 * Reviews: what customers said about this painter's work, and their stars. Web reference:
 * HueVistaaPainter app/(app)/profile (its reviews).
 *
 * A customer can review a job once the painter has billed it. The HueVistaa team reads each one
 * before it is shown, so the ones still being read are counted and not quoted.
 */
export default function PainterReviews() {
  const { colors, hues, space } = useTheme();
  const reviews = useQuery({ queryKey: keys.painterReviews, queryFn: painterApi.reviews });
  const pull = usePullToRefresh(() => reviews.refetch());
  const r = reviews.data;
  const h = hues.points;

  return (
    <ColourScreen
      hue="points"
      ghost="star"
      back="/painter/profile"
      title={t("painter.reviews.title")}
      lede={t("painter.reviews.lead")}
      head={
        r?.averageRating != null && r.published > 0 ? (
          <View style={[styles.row, { gap: space.md }]} accessible testID="reviews-average">
            <Text variant="figure" color={h.blockOn}>
              {r.averageRating.toFixed(1)}
            </Text>
            <View style={{ gap: 2 }}>
              <Stars rating={r.averageRating} size={24} off={h.blockGlass} />
              <Text variant="small" color={h.blockSoft}>
                {r.published === 1 ? t("painter.reviews.fromOne") : t("painter.reviews.from", { n: r.published })}
              </Text>
            </View>
          </View>
        ) : undefined
      }
      onRefresh={pull.onRefresh}
      refreshing={pull.refreshing}
    >
      {reviews.isPending ? (
        <View style={{ gap: space.md }} testID="reviews-loading">
          <Skeleton height={110} radius={20} />
          <Skeleton height={110} radius={20} />
        </View>
      ) : !r ? (
        <ErrorState error={reviews.error} onRetry={() => void reviews.refetch()} />
      ) : (
        <View style={{ gap: space.md }}>
          {r.waiting > 0 ? (
            <Banner tone="info" icon="clock" message={r.waiting === 1 ? t("painter.reviews.waitingOne") : t("painter.reviews.waitingMany", { n: r.waiting })} testID="reviews-waiting" />
          ) : null}
          {r.items.length === 0 ? <EmptyState icon="star" hue="rewards" title={t("painter.reviews.emptyTitle")} body={t("painter.reviews.emptyBody")} /> : null}
          {r.items.map((review) => (
            <Review key={review.id} review={review} off={colors.ruleStrong} />
          ))}
        </View>
      )}
    </ColourScreen>
  );
}

function Review({ review, off }: { review: OwnReview; off: string }) {
  return (
    <Card testID={`review-${review.id}`}>
      <View style={[styles.row, styles.between]}>
        <Stars rating={review.rating} size={20} off={off} />
        <Text variant="small" tone="mute">
          {formatServerDate(review.createdAt)}
        </Text>
      </View>
      {review.body?.trim() ? <Text variant="painterBody">{review.body.trim()}</Text> : null}
      <Text variant="smallStrong" tone="soft">
        {review.displayName?.trim() || t("painter.reviews.customer")}
      </Text>
    </Card>
  );
}

/** Five stars, the given ones in marigold. Read out as "4 out of 5 stars". */
function Stars({ rating, size, off }: { rating: number; size: number; off: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.row} accessible accessibilityRole="image" accessibilityLabel={t("painter.reviews.starsSpoken", { n: Number.isInteger(rating) ? rating : rating.toFixed(1) })}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Icon key={n} name="star" size={size} color={n <= Math.round(rating) ? colors.sun : off} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center" },
  between: { justifyContent: "space-between" },
});
