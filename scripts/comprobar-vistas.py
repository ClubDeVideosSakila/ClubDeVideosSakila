"""Abre las vistas públicas en el navegador real del corredor de pruebas."""
import argparse
import json
from pathlib import Path

from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import WebDriverWait


def comprobar(navegador, sitio, destino):
    opciones = {
        "Chrome": (webdriver.Chrome, webdriver.ChromeOptions),
        "Firefox": (webdriver.Firefox, webdriver.FirefoxOptions),
        "Safari": (webdriver.Safari, webdriver.SafariOptions),
        "Edge": (webdriver.Edge, webdriver.EdgeOptions),
    }
    crear, clase = opciones[navegador]
    config = clase()
    if navegador != "Safari":
        config.add_argument("-headless" if navegador == "Firefox" else "--headless=new")
    destino.mkdir(parents=True, exist_ok=True)
    filas = []
    with crear(options=config) as browser:
        browser.set_page_load_timeout(120)
        browser.get(sitio)
        for ancho in (360, 768, 1280):
            # Un iframe del mismo origen fija el viewport CSS incluso en Safari de escritorio,
            # cuyo tamaño de ventana exterior tiene un mínimo dependiente del sistema.
            browser.switch_to.default_content()
            frame = browser.execute_script("""
                document.querySelector('#sqa-viewport')?.remove();
                const el = document.createElement('iframe');
                el.id='sqa-viewport';
                el.style.cssText='position:absolute;top:0;left:0;max-width:none;border:0;height:850px';
                el.style.width=arguments[0]+'px';
                el.src=arguments[1];
                document.body.appendChild(el);
                return el;
            """, ancho, sitio.rstrip("/") + "/#/inicio")
            browser.switch_to.frame(frame)
            for ruta in ("inicio", "catalogo", "ayuda"):
                browser.execute_script("location.hash=arguments[0]", "#/" + ruta)
                titulo = WebDriverWait(browser, 30).until(
                    lambda driver: driver.find_element(By.CSS_SELECTOR, "#" + ruta + " h1").text.strip()
                )
                medida = browser.execute_script(
                    "return [innerWidth, document.documentElement.clientWidth, document.documentElement.scrollWidth]"
                )
                filas.append(dict(navegador=navegador, version=browser.capabilities.get("browserVersion"),
                                  ruta=ruta, titulo=titulo, ancho=ancho, medido=medida))
                print(navegador, ruta, medida, flush=True)
                if abs(medida[0] - ancho) > 1 or medida[2] > medida[0] + 1:
                    raise AssertionError(f"{ruta} a {ancho} px: medidas {medida}")
            browser.save_screenshot(str(destino / f"{navegador}-{ancho}.png"))
    (destino / "resultados.json").write_text(json.dumps(filas, ensure_ascii=False, indent=2), encoding="utf-8")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("navegador", choices=["Chrome", "Firefox", "Safari", "Edge"])
    parser.add_argument("sitio")
    parser.add_argument("destino", type=Path)
    args = parser.parse_args()
    comprobar(args.navegador, args.sitio, args.destino)
