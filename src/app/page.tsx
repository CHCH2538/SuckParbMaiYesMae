import { getStrings } from "@/strings";

export default function HomePage() {
  const strings = getStrings();
  return (
    <main className="flex flex-1 flex-col gap-6 py-8">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold">{strings.app.name}</h1>
        <p className="text-base">{strings.app.tagline}</p>
      </header>
      <section aria-labelledby="trips-heading" className="flex flex-col gap-2 border-t-2 border-current pt-4">
        <h2 id="trips-heading" className="text-xl font-semibold">
          {strings.home.heading}
        </h2>
        <p className="text-base">{strings.home.empty}</p>
      </section>
    </main>
  );
}
