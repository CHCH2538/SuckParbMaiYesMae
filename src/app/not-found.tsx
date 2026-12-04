import { Search } from "lucide-react";
import { getStrings } from "@/strings";
import { NotFoundScreen } from "@/app/_components/not-found-screen";

// S19 bad link: any URL the app doesn't have, and notFound() outside a Trip.
export default function NotFound() {
  const t = getStrings().errors.notFound;
  return <NotFoundScreen icon={Search} tone="error" title={t.title} body={t.body} />;
}
