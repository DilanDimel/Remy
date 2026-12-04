import { View } from "react-native";
import type { AchievementState } from "@shared/achievements";
import { Icon, type IconName } from "@/components/ui";
import { useTheme, type Colors } from "@/lib/theme";
import { brand } from "@/lib/tokens";

// Remy's outfits as cloth swatches (Dec 4, one Remy face per screen): the jacket colour with the tie or collar in the
// middle, like the website's OutfitSwatch (client/src/components/OutfitPicker.tsx).
export const OUTFIT_ORDER = ["suit", "tweed", "navy", "cardigan", "camel", "oxblood", "gown"] as const;
const CLOTH: Record<string, [string, string]> = {
  suit: [brand.schSuit, brand.schTie], tweed: [brand.schTweed, brand.schBrown], navy: [brand.schNavy, brand.schWine], cardigan: [brand.schKnit, brand.schTweed],
  camel: [brand.schCamel, brand.schBlack], oxblood: [brand.schOx, brand.schVest], gown: [brand.schBlack, brand.schBulb],
};

export function OutfitSwatch({ outfit, size = 44 }: { outfit: string; size?: number }) {
  const [jacket, tie] = CLOTH[outfit] || CLOTH.suit!;
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: jacket, alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
      <View style={{ width: size * 0.34, height: size * 0.62, backgroundColor: brand.schCream, borderBottomLeftRadius: size * 0.17, borderBottomRightRadius: size * 0.17, alignItems: "center", marginTop: -size * 0.38 }}>
        <View style={{ width: size * 0.12, height: size * 0.44, backgroundColor: tie, borderBottomLeftRadius: size * 0.06, borderBottomRightRadius: size * 0.06, marginTop: size * 0.14 }} />
      </View>
    </View>
  );
}

const ICON: Record<string, IconName> = { resume: "doc", numbers: "trend", linkedin: "you", tailor: "zap", applied: "jobs", thickskin: "heart", network: "you", story: "book", practice: "chat", interview: "flag", offer: "award" };
/** An achievement's colour: its --gem-* hue ("sky" → gemSky). */
export const hueOf = (c: Colors, hue: string) => (c as any)["gem" + hue.charAt(0).toUpperCase() + hue.slice(1)] as string || c.fox;

/** One achievement badge (the website's Badge): filled in its own colour once earned, an outline until then. */
export function Badge({ a, size = 44 }: { a: AchievementState; size?: number }) {
  const { c } = useTheme();
  const h = hueOf(c, a.hue);
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: a.earned ? h : "transparent", borderWidth: a.earned ? 0 : 2, borderColor: c.line, alignItems: "center", justifyContent: "center" }}>
      <Icon name={ICON[a.id] || "award"} size={Math.round(size * 0.46)} color={a.earned ? brand.white : c.faint} strokeWidth={2.2} />
    </View>
  );
}
