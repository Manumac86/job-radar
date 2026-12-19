import { expect, test, type Page } from "@playwright/test";

// App icon (job-dashboard spec "App icon in the browser", remote-access spec "Home screen on the
// phone"; app-icon change, design D4–D6).

/** Every icon and manifest URL the page links in its head. */
async function headLinks(page: Page) {
  return page.locator("head").evaluate((head) => {
    const links = [...head.querySelectorAll("link")].map((l) => ({
      rel: l.getAttribute("rel") ?? "",
      href: l.getAttribute("href") ?? "",
      type: l.getAttribute("type"),
      sizes: l.getAttribute("sizes"),
    }));
    const meta = (name: string) =>
      head.querySelector(`meta[name="${name}"]`)?.getAttribute("content") ?? null;
    return {
      icons: links.filter((l) => l.rel === "icon"),
      apple: links.filter((l) => l.rel === "apple-touch-icon"),
      manifest: links.filter((l) => l.rel === "manifest"),
      appleTitle: meta("apple-mobile-web-app-title"),
    };
  });
}

test("every page links the favicon, the SVG icon, the Apple touch icon and the manifest", async ({
  page,
  request,
}) => {
  // /offers: the home-screen name must still be "Job Radar", not the page title.
  await page.goto("/offers");
  await expect(page).toHaveTitle("Offers · Job Radar");
  const head = await headLinks(page);

  expect(head.appleTitle).toBe("Job Radar");
  expect(head.icons.map((l) => l.href.split("?")[0]).sort()).toEqual(["/favicon.ico", "/icon.svg"]);
  expect(head.apple).toHaveLength(1);
  expect(head.apple[0]?.sizes).toBe("180x180");
  expect(head.manifest.map((l) => l.href)).toEqual(["/manifest.webmanifest"]);

  const expected: [string, RegExp][] = [
    [
      head.icons.find((l) => l.href.startsWith("/favicon.ico"))!.href,
      /^image\/(x-icon|vnd\.microsoft\.icon)/,
    ],
    [head.icons.find((l) => l.href.startsWith("/icon.svg"))!.href, /^image\/svg\+xml/],
    [head.apple[0]!.href, /^image\/png/],
    ["/manifest.webmanifest", /^application\/manifest\+json/],
  ];
  for (const [href, type] of expected) {
    const res = await request.get(href);
    expect(res.status(), href).toBe(200);
    expect(res.headers()["content-type"], href).toMatch(type);
  }
});

test("the manifest opens the dashboard on the same address, without the browser bar", async ({
  request,
}) => {
  const manifest = await (await request.get("/manifest.webmanifest")).json();
  expect(manifest).toMatchObject({
    id: "/",
    name: "Job Radar",
    short_name: "Job Radar",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#0a1021",
    theme_color: "#0a1021",
  });
  expect(manifest.icons.length).toBeGreaterThan(0);
  for (const icon of manifest.icons as { src: string; type: string }[]) {
    expect(icon.src.startsWith("/"), "relative to the address it was loaded from").toBe(true);
    const res = await request.get(icon.src);
    expect(res.status(), icon.src).toBe(200);
    expect(res.headers()["content-type"]).toContain(icon.type);
  }
});

test("loading pages and their icons asks no other host and registers no service worker", async ({
  page,
}) => {
  const hosts = new Set<string>();
  const failed: string[] = [];
  page.on("request", (req) => {
    const url = new URL(req.url());
    if (url.protocol.startsWith("http")) hosts.add(url.host);
  });
  page.on("response", (res) => {
    if (/favicon|icon|manifest/.test(res.url()) && res.status() >= 400)
      failed.push(`${res.status()} ${res.url()}`);
  });

  for (const path of ["/", "/offers"]) {
    await page.goto(path);
    const head = await headLinks(page);
    // Fetch each linked file from the page, as the browser does for the tab and the home screen.
    const hrefs = [...head.icons, ...head.apple, ...head.manifest].map((l) => l.href);
    const statuses = await page.evaluate(
      (urls) => Promise.all(urls.map((u) => fetch(u).then((r) => r.status))),
      hrefs,
    );
    expect(statuses.every((s) => s === 200)).toBe(true);
  }

  expect(failed).toEqual([]);
  expect([...hosts]).toEqual([new URL(page.url()).host]);
  const registrations = await page.evaluate(async () =>
    "serviceWorker" in navigator ? (await navigator.serviceWorker.getRegistrations()).length : 0,
  );
  expect(registrations).toBe(0);
});
