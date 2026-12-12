import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Loading, Sect, T } from "@/components/ui";
import { GROUPS, ProfileFields } from "@/components/ProfileFields";
import { ProfilePhoto } from "@/components/ProfilePhoto";
import { useSession } from "@/lib/session";
import { useTheme } from "@/lib/theme";

/** Edit your profile, native: every line edits in place and saves on its own (the website's Account rows, PR #835). */
export default function ProfileScreen() {
  const { ws } = useSession();
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  if (!ws) return <Loading />;
  return (
    <ScrollView testID="profile-screen" style={{ flex: 1, backgroundColor: c.bg }} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 32 }}>
      <ProfilePhoto />
      <T kind="muted" style={{ marginTop: 12 }}>Tap a line to change it. Changes update which openings fit you. Approved resumes are never rewritten.</T>
      {GROUPS.map(([title, keys]) => (
        <View key={title}>
          <Sect title={title} />
          <ProfileFields keys={keys} testID={`profile-group-${title.toLowerCase().replace(/\W+/g, "-")}`} />
        </View>
      ))}
    </ScrollView>
  );
}
