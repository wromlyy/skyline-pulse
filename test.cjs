const launch = require("./browser.cjs"),
  assert = require("node:assert/strict");
(async () => {
  const b = await launch();
  try {
    const phone = process.argv.includes("mobile");
    const page = await b.newPage({
      viewport: phone
        ? { width: 740, height: 390 }
        : { width: 960, height: 540 },
      hasTouch: phone,
      isMobile: phone,
    });
    page.setDefaultTimeout(120000);
    let errors = [];
    page.on("pageerror", (e) => {
      errors.push(e);
      console.log(e);
    });
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
      console.log(m.text().slice(0, 350));
    });
    await page.goto(process.env.URL || "http://127.0.0.1:8080/");
    await page.waitForSelector("#choose", { timeout: 45000 });
    const wait = (ms) => page.waitForTimeout(ms);
    const shot = async (n) => {
      await wait(1100);
      await page.screenshot({ path: (phone ? "m" : "p") + n + ".jpg" });
    };
    await wait(4500);
    await shot(0);
    await page.click(phone ? "#mobile" : "#pc");
    await page.click("#start");
    await shot(1);
    console.log(await page.locator("#level").innerText());
    if (phone) {
      const c = await page.context().newCDPSession(page);
      let touches = await page.evaluate(() =>
        ["#pad", "[data-k=web]", "#view"].map((s, id) => {
          let r = document.querySelector(s).getBoundingClientRect();
          return { id, x: r.x + r.width / 2, y: r.y + r.height / 2 };
        }),
      );
      const send = (type) =>
        c.send("Input.dispatchTouchEvent", { type, touchPoints: touches });
      await send("touchStart");
      touches[0].y -= 31;
      touches[2].x += 51;
      await send("touchMove");
      await shot(2);
      touches = [];
      await send("touchEnd");
    } else {
      await page.keyboard.down("w");
      await page.mouse.down();
      await shot(2);
      await page.mouse.up();
      await page.keyboard.up("w");
    }
    console.log(await page.locator("#level").innerText());
    await page.evaluate(() => document.getElementById("pause").click());
    await page.click("#full");
    console.log(
      "fullscreen",
      await page.evaluate(() => !!document.fullscreenElement),
    );
    await page.click("#full");
    await page.reload();
    await page.waitForSelector("#resume");
    await page.click("#resume");
    await shot(3);
    assert.equal(errors.length, 0);
  } finally {
    await b.close();
  }
})();
