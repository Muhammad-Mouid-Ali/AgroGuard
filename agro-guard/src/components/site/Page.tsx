import SiteFooter from "@/components/site/SiteFooter";

/** The frame of an ordinary page: title, short introduction, content and footer. */
export default function Page({
  title,
  intro,
  children,
}: {
  title: string;
  intro?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <>
      <main id="main" className="mx-auto w-full max-w-6xl px-4 pt-8 pb-16 sm:px-6 sm:pt-12">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{title}</h1>
        {intro && <p className="mt-3 max-w-2xl text-lg text-moss">{intro}</p>}
        <div className="mt-8">{children}</div>
      </main>
      <SiteFooter />
    </>
  );
}
