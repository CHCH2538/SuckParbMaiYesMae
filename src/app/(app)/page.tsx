import { requireActor } from "@/server/auth/session";
import { getStrings } from "@/strings";
import { signOut } from "./actions";

export default async function HomePage() {
  const actor = await requireActor("/");
  const strings = getStrings();
  return (
    <main className="flex flex-1 flex-col gap-6 py-8">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold">{strings.app.name}</h1>
        <p className="text-base">
          {strings.home.greeting} {actor.name}
        </p>
      </header>
      <section aria-labelledby="trips-heading" className="flex flex-col gap-2 border-t-2 border-current pt-4">
        <h2 id="trips-heading" className="text-xl font-semibold">
          {strings.home.heading}
        </h2>
        <p className="text-base">{strings.home.empty}</p>
      </section>
      <form action={signOut}>
        <button type="submit" className="min-h-11 rounded-full border-2 border-current px-4 text-base">
          {strings.home.signOut}
        </button>
      </form>
    </main>
  );
}
