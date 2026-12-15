from playwright.sync_api import sync_playwright
import os

out = "/opt/.manus/current"
os.makedirs(out, exist_ok=True)
base = "https://pet-amor.pages.dev"
errors = []

def scroll_all(page):
    page.evaluate("""async () => {
        for (let y = 0; y < document.body.scrollHeight; y += 600) {
            window.scrollTo(0, y);
            await new Promise(r => setTimeout(r, 80));
        }
        window.scrollTo(0, 0);
    }""")
    page.wait_for_timeout(600)

with sync_playwright() as pw:
    browser = pw.chromium.launch()

    # ---------- celular 390 ----------
    ctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
    page = ctx.new_page()
    page.on("pageerror", lambda e: errors.append(f"390: {e}"))
    page.goto(base + "/", wait_until="networkidle")
    page.wait_for_timeout(900)
    page.screenshot(path=f"{out}/final-m-01-banner.png")
    page.get_by_role("button", name="Aceitar estatísticas").click()
    page.wait_for_timeout(400)
    page.screenshot(path=f"{out}/final-m-02-home.png")
    print("home mobile altura:", page.evaluate("document.body.scrollHeight"))
    page.screenshot(path=f"{out}/final-m-03-home-completa.png", full_page=True, animations="disabled")
    page.click(".ds-menu-toggle")
    page.wait_for_timeout(500)
    page.screenshot(path=f"{out}/final-m-04-menu-aberto.png")
    page.keyboard.press("Escape")
    page.wait_for_timeout(300)

    page.goto(base + "/sobre-a-mariana", wait_until="networkidle")
    scroll_all(page)
    page.screenshot(path=f"{out}/final-m-05-sobre-mariana.png")
    page.screenshot(path=f"{out}/final-m-06-sobre-completa.png", full_page=True, animations="disabled")

    page.goto(base + "/avaliacoes", wait_until="networkidle")
    page.wait_for_timeout(600)
    page.locator("text=Compartilhar minha experiência").first.scroll_into_view_if_needed()
    page.wait_for_timeout(400)
    page.screenshot(path=f"{out}/final-m-07-cta-avaliacoes.png")
    thumb = page.locator(".ds-review-photo, .ds-lightbox-trigger, button[aria-label*='foto']").first
    if thumb.count():
        thumb.click()
        page.wait_for_timeout(600)
        page.screenshot(path=f"{out}/final-m-08-lightbox.png")
    ctx.close()

    # ---------- desktop 1280 ----------
    ctx = browser.new_context(viewport={"width": 1280, "height": 900})
    page = ctx.new_page()
    page.on("pageerror", lambda e: errors.append(f"1280: {e}"))
    page.goto(base + "/", wait_until="networkidle")
    page.wait_for_timeout(900)
    page.screenshot(path=f"{out}/final-d-01-banner.png")
    page.get_by_role("button", name="Só o essencial").click()
    page.wait_for_timeout(400)
    page.screenshot(path=f"{out}/final-d-02-home.png")
    page.click(".ds-menu-toggle")
    page.wait_for_timeout(500)
    page.screenshot(path=f"{out}/final-d-03-menu-aberto.png")
    page.keyboard.press("Escape")
    page.goto(base + "/sobre-a-mariana", wait_until="networkidle")
    scroll_all(page)
    page.screenshot(path=f"{out}/final-d-04-sobre-mariana.png")
    page.goto(base + "/bairros/centro", wait_until="networkidle")
    page.wait_for_timeout(500)
    page.screenshot(path=f"{out}/final-d-05-bairro-centro.png")
    ctx.close()
    browser.close()

print("erros:", errors[:10])
