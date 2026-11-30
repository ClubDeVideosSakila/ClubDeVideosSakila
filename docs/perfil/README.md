# Personalizar el perfil de proyecto

1. Edita `datos.json` con integrantes, paralelo, el enlace al diseño en Figma, el enlace al prototipo y la URL comprobada de Pages. Registra fecha y pruebas públicas reales. En `perfil.md` completa resultados de entrevistas, las conclusiones, responsables, gastos y pruebas con tus evidencias.
2. `figuras/` contiene la lámina de diseño y las tres vistas C4 usadas en el texto. Si ajustas un diagrama, actualiza su DOT y SVG en `docs/c4/` y reemplaza el PNG correspondiente aquí. Si modificas el diseño en Figma, exporta una lámina actualizada a `figuras/figma.jpg`.
3. En Windows, con Python 3 y Arial instalados, ejecuta desde la raíz del repositorio:

```powershell
py -m pip install reportlab
py docs/perfil/generar.py
```

En otro sistema, define `ARIAL_DIR` como la carpeta de tus archivos Arial con nombres arial.ttf, arialbd.ttf y ariali.ttf. La salida es `docs/perfil/Perfil-Sakila.pdf`. Abre el PDF y comprueba los enlaces y saltos de página antes de entregar. El parámetro `---pagina---` en el fuente permite controlar dónde comienza el siguiente apartado.

La guía docente exige Carta, márgenes de 3 cm a la izquierda y 2,5 cm en los otros lados, texto base Arial 12 negro justificado con interlineado de 18 pt. La portada queda sin número. La introducción comienza en la página numerada 1. Los enlaces de demostración y la aprobación de las pruebas corresponden al equipo que presenta el proyecto.
