const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { test } = require("node:test");

const root = path.resolve(__dirname, "..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");

test("homepage SEO tags use only published locations", () => {
  assert.match(html, /<title>Phòng gym Bình Thạnh, Quận 1 \| Victoria Fitness<\/title>/);
  assert.match(html, /<h1 id="hero-title">\s*<span class="hero-title-line">Phòng gym<\/span>\s*<span class="hero-title-line">Bình Thạnh &amp; Quận 1<\/span>\s*<\/h1>/);
  assert.match(html, /Tập luyện bền vững bắt đầu từ một lựa chọn đúng/);
  assert.match(html, /rel="canonical" href="https:\/\/www\.victoriafitness\.vn\/"/);
  assert.match(html, /property="og:image" content="https:\/\/www\.victoriafitness\.vn\/assets\/victoria-boxing-kettlebell-hero\.jpg"/);
  assert.match(html, /property="og:url" content="https:\/\/www\.victoriafitness\.vn\/"/);
  assert.match(html, /1445114913415739/);
  assert.match(html, /DB0G8JJC77U5SC4FO7I0/);
  assert.match(html, /class="course-price">từ 499k\/tháng</);
  assert.equal(html.replaceAll("từ 499k/tháng", "").includes("từ 499k"), false);
  assert.equal(html.includes("9.420.000"), false);
  assert.equal(html.includes("28.600.000"), false);
  assert.equal(html.includes("785.000"), false);
  assert.equal(html.includes("2.384.000"), false);
  assert.equal(html.includes("299.000"), false);
  assert.equal(html.includes("350K"), false);
  assert.equal(/399\s*k/i.test(html), false);
  assert.equal(html.includes("399.000"), false);
  assert.match(html, /const PACKAGE_PRICE_VND = \{ Platinum: 9420000, Ruby: 28600000 \}/);
  assert.equal(html.includes("7.700.000"), false);
  assert.match(html, /type="application\/ld\+json"/);
  assert.equal((html.match(/"@type": "Question"/g) || []).length, 5);
  assert.match(html, /"@type": \[\s*"HealthClub",\s*"ExerciseGym"/);
  assert.equal((html.match(/"@type": \[\s*"HealthClub",\s*"ExerciseGym"/g) || []).length, 2);
  assert.match(html, /Victoria Fitness Lê Quang Định/);
  assert.match(html, /Victoria Fitness Bùi Thị Xuân/);
  assert.match(html, /Lê Quang Định · Bùi Thị Xuân/);
  assert.match(html, /activateBranch\("le-quang-dinh"\)/);
  assert.equal(html.includes("Nguyễn Gia Trí"), false);
  assert.equal(html.includes("nguyen-gia-tri"), false);
  assert.equal(html.includes("3 chi nhánh"), false);
  assert.equal(html.includes("Ba chi nhánh"), false);
});

test("worker redirects apex and fails open to assets", async () => {
  const { handle } = await import("../src/worker.mjs");
  const seen = [];
  const env = { ASSETS: { async fetch(request) { seen.push(new URL(request.url).pathname); return new Response("asset", { status: 200 }); } } };
  const apex = await handle(new Request("http://victoriafitness.vn/bang-gia?utm_source=fb#dang-ky"), env);
  assert.equal(apex.status, 301);
  assert.equal(apex.headers.get("location"), "https://www.victoriafitness.vn/bang-gia?utm_source=fb#dang-ky");
  const wwwHttp = await handle(new Request("http://www.victoriafitness.vn/phong-gym-quan-1?utm_source=fb"), env);
  assert.equal(wwwHttp.status, 301);
  assert.equal(wwwHttp.headers.get("location"), "https://www.victoriafitness.vn/phong-gym-quan-1?utm_source=fb");
  const apexHttps = await handle(new Request("https://victoriafitness.vn/phong-gym-binh-thanh?utm_medium=cpc"), env);
  assert.equal(apexHttps.status, 301);
  assert.equal(apexHttps.headers.get("location"), "https://www.victoriafitness.vn/phong-gym-binh-thanh?utm_medium=cpc");
  const home = await handle(new Request("https://www.victoriafitness.vn/"), env);
  assert.equal(home.status, 200);
  assert.equal(seen.at(-1), "/");
  const broken = await handle(new Request("https://www.victoriafitness.vn/yoga"), env, () => { throw new Error("redirect bug"); });
  assert.equal(broken.status, 200);
  assert.equal(await broken.text(), "asset");
  assert.equal(seen.at(-1), "/yoga");
});

test("public SEO files", () => {
  const robots = fs.readFileSync(path.join(root, "public/robots.txt"), "utf8");
  const sitemap = fs.readFileSync(path.join(root, "public/sitemap.xml"), "utf8");
  const llms = fs.readFileSync(path.join(root, "public/llms.txt"), "utf8");
  const missing = fs.readFileSync(path.join(root, "public/404.html"), "utf8");
  assert.match(robots, /^Allow: \/$/m);
  assert.match(robots, /^Disallow: \/api\/$/m);
  assert.match(robots, /^Sitemap: https:\/\/www\.victoriafitness\.vn\/sitemap\.xml$/m);
  assert.match(robots, /content signals/);
  assert.match(sitemap, /<loc>https:\/\/www\.victoriafitness\.vn\/<\/loc>/);
  assert.match(sitemap, /<loc>https:\/\/www\.victoriafitness\.vn\/phong-gym-quan-1<\/loc>/);
  assert.match(sitemap, /<loc>https:\/\/www\.victoriafitness\.vn\/phong-gym-binh-thanh<\/loc>/);
  assert.equal(sitemap.includes("khoa-tap-9-tuan"), false);
  assert.equal((sitemap.match(/<loc>/g) || []).length, 4);
  assert.match(sitemap, /<lastmod>2026-12-27<\/lastmod>/);
  assert.match(llms, /có 2 chi nhánh tại TP\.HCM/);
  assert.match(llms, /^# Victoria Fitness$/m);
  assert.equal(llms.includes("Victoria Fitness & Yoga"), false);
  assert.match(llms, /ở cả hai chi nhánh/);
  assert.match(llms, /Lê Quang Định, Quận Bình Thạnh/);
  assert.match(llms, /Bùi Thị Xuân, Quận 1/);
  assert.equal(llms.includes("Nguyễn Gia Trí"), false);
  assert.equal(llms.includes("nguyen-gia-tri"), false);
  assert.equal(llms.includes("3 chi nhánh"), false);
  assert.match(llms, /từ 499k\/tháng/);
  assert.equal(llms.replaceAll("từ 499k/tháng", "").includes("từ 499k"), false);
  assert.equal(llms.includes("9.420.000đ"), false);
  assert.equal(llms.includes("28.600.000đ"), false);
  assert.equal(llms.includes("299.000đ"), false);
  assert.equal(llms.includes("350K"), false);
  assert.match(llms, /1900 299 991/);
  assert.match(missing, /Về trang chủ/);
  assert.equal(fs.existsSync(path.join(root, "public/favicon.ico")), true);
  const config = fs.readFileSync(path.join(root, "wrangler.jsonc"), "utf8");
  assert.match(config, /"name": "rough-night-ed55"/);
  assert.match(config, /"run_worker_first": true/);
  assert.match(config, /"not_found_handling": "404-page"/);
});

test("homepage links to branch landing pages and drops leftover Yoga copy", () => {
  assert.match(html, /href="\/phong-gym-quan-1"/);
  assert.match(html, /href="\/phong-gym-binh-thanh"/);
  assert.equal(html.includes("/khoa-tap-9-tuan"), false);
  assert.match(html, /id="khoa-9-tuan"/);
  assert.match(html, /"alternateName": "Victoria Fitness"/);
  assert.equal(html.includes("Victoria Fitness & Yoga"), false);
  assert.equal(html.includes("Victoria Fitness &amp; Yoga"), false);
  assert.equal(html.includes("Phòng Yoga"), false);
  assert.match(html, /Không gian tập luyện tại Lê Quang Định/);
  assert.match(html, /Không gian tập luyện tại Victoria Lê Quang Định/);
  assert.equal(html.includes("Group X"), false);
  assert.equal(/399\s*k/i.test(html), false);
});

test("branch landing pages publish required SEO fields", () => {
  const q1 = fs.readFileSync(path.join(root, "public/phong-gym-quan-1.html"), "utf8");
  const bt = fs.readFileSync(path.join(root, "public/phong-gym-binh-thanh.html"), "utf8");
  const llms = fs.readFileSync(path.join(root, "public/llms.txt"), "utf8");

  assert.equal(fs.existsSync(path.join(root, "public/khoa-tap-9-tuan.html")), false);
  assert.equal(llms.includes("khoa-tap-9-tuan"), false);

  assert.match(q1, /<title>Phòng gym Quận 1 – Victoria Fitness Bùi Thị Xuân<\/title>/);
  assert.match(q1, /<meta name="description" content="Phòng gym Victoria Fitness tại 168B Bùi Thị Xuân, P\.Phạm Ngũ Lão, Quận 1\. Mở cửa 05:30–22:00 hằng ngày\. Hotline 1900 299 991\.">/);
  assert.match(q1, /rel="canonical" href="https:\/\/www\.victoriafitness\.vn\/phong-gym-quan-1"/);
  assert.match(q1, /168B Bùi Thị Xuân, P\.Phạm Ngũ Lão, Q\.1/);
  assert.match(q1, /05:30–22:00 hằng ngày/);
  assert.match(q1, /1900 299 991/);
  assert.match(q1, /"@type": \["HealthClub", "ExerciseGym"\]/);
  assert.match(q1, /"@id": "https:\/\/www\.victoriafitness\.vn\/phong-gym-quan-1#healthclub"/);
  assert.match(q1, /"url": "https:\/\/www\.victoriafitness\.vn\/phong-gym-quan-1"/);
  assert.match(q1, /"@type": "BreadcrumbList"/);
  assert.match(q1, /href="\/phong-gym-binh-thanh"/);
  assert.match(q1, /href="\/#khoa-9-tuan"/);
  assert.match(q1, /href="#tu-van"/);
  assert.match(q1, /class="brand-logo"/);
  assert.match(q1, /từ 499k\/tháng/);
  assert.match(q1, /<option selected>Bùi Thị Xuân<\/option>/);
  assert.match(q1, /name="company_website"/);
  assert.match(q1, /\/api\/lead/);

  assert.match(bt, /<title>Phòng gym Bình Thạnh – Victoria Fitness Lê Quang Định<\/title>/);
  assert.match(bt, /<meta name="description" content="Phòng gym Victoria Fitness tại 329–331 Lê Quang Định, P\.5, Bình Thạnh\. Mở cửa 05:30–22:00 hằng ngày\. Hotline 1900 299 991\.">/);
  assert.match(bt, /rel="canonical" href="https:\/\/www\.victoriafitness\.vn\/phong-gym-binh-thanh"/);
  assert.match(bt, /329–331 Lê Quang Định, P\.5, Q\.Bình Thạnh/);
  assert.match(bt, /"@type": \["HealthClub", "ExerciseGym"\]/);
  assert.match(bt, /"url": "https:\/\/www\.victoriafitness\.vn\/phong-gym-binh-thanh"/);
  assert.match(bt, /"@type": "BreadcrumbList"/);
  assert.match(bt, /href="\/phong-gym-quan-1"/);
  assert.match(bt, /href="\/#khoa-9-tuan"/);
  assert.match(bt, /<option selected>Lê Quang Định<\/option>/);
  assert.equal(bt.includes("Phòng Yoga"), false);
  assert.match(bt, /Không gian tập luyện tại Victoria Lê Quang Định/);

  for (const page of [q1, bt]) {
    assert.equal(page.includes("/khoa-tap-9-tuan"), false);
    assert.equal(page.includes("Group X"), false);
    assert.equal(/399\s*k/i.test(page), false);
    assert.equal(page.includes("Nguyễn Gia Trí"), false);
    assert.equal(page.includes("9.420.000"), false);
    assert.equal(page.includes("28.600.000"), false);
    assert.equal(page.replaceAll("từ 499k/tháng", "").includes("từ 499k"), false);
  }
});
