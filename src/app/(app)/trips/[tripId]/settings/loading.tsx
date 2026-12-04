import { SettingsSkeleton } from "@/app/(app)/_components/screen-skeletons";

// Trip settings, while they load.
export default function SettingsLoading() {
  return (
    <main className="flex flex-1 flex-col">
      <SettingsSkeleton />
    </main>
  );
}
