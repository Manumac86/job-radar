import { expect, test } from "@playwright/test";

// conversations-and-reposts: one conversation linked to several applications, counted once on
// Metrics; and a reposted role merged by the owner. Fictional data only.
test.describe.configure({ mode: "serial" });

test("a conversation is logged on an application and the others at its company", async ({
  page,
}) => {
  await page.goto("/pipeline");
  await page
    .getByRole("button", { name: "Fourth Coffee Backend Engineer", exact: true })
    .first()
    .click();
  const drawer = page.getByRole("dialog");
  const section = drawer.getByTestId("conversations");
  const form = section.getByRole("form", { name: "Log a conversation" });
  await form.getByLabel("Kind").selectOption("recruiter_call");
  const others = form.getByRole("checkbox");
  const linked = await others.count();
  for (let i = 0; i < linked; i++) await others.nth(i).check();
  await form.getByRole("button", { name: "Log conversation" }).click();
  await expect(
    page
      .getByText(
        linked ? `Conversation logged on ${linked + 1} applications` : "Conversation logged",
      )
      .first(),
  ).toBeVisible();
  await expect(section.getByTestId("conversation-list")).toContainText("Recruiter call");

  await page.goto("/metrics?period=all");
  const figures = page.getByTestId("top-figures");
  await expect(figures).toContainText(/Conversations\s*1(?!\d)/);
  // The funnel by market counts the applications that reached the conversation.
  await expect(page.getByTestId("funnel-conversed").first()).toBeVisible();
  await page.goto("/metrics?period=30");
  await expect(figures).toContainText("Conversations a week");
});

test("a reposted role is suggested and merged into the earlier offer", async ({ page }) => {
  await page.goto("/offers?q=Repostline");
  await page.getByRole("link", { name: "Senior Frontend Engineer", exact: true }).click();
  const notice = page.getByTestId("repost-notice");
  await expect(notice).toContainText("Possible repost of Senior Frontend Engineer (React)");
  await notice.getByRole("button", { name: "Merge" }).click();
  await expect(page.getByText("Merged as one role").first()).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Senior Frontend Engineer (React)",
  );
  await page.goto("/offers?q=Repostline");
  await expect(page.getByTestId("offer-row")).toHaveCount(1);
});
