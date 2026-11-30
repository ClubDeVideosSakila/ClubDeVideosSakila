# Modelo C4 de Sakila

Lee los tres niveles en orden. Cada flecha lleva un verbo o protocolo. Los marcos discontinuos en los niveles 2 y 3 delimitan el sistema o el contenedor ampliado.

1. **Contexto.** Visitante, socio y administrador usan el mismo sistema. Cinemeta y EmailJS están fuera del club. [Diagrama de contexto](01-contexto.svg).
2. **Contenedores.** Pages distribuye el sitio. La SPA se ejecuta en el navegador. Render verifica identidad y permisos. Supabase aloja las tablas: el navegador no recibe credenciales de la base. [Diagrama de contenedores](02-contenedores.svg).
3. **Componentes.** La vista se relaciona con el enrutador, los componentes y el estado compartido. El adaptador remoto y el almacén local tienen responsabilidades distintas. [Diagrama de componentes](03-componentes.svg).

Los tres archivos DOT son editables. Después de cambiar uno, regenera su imagen con Graphviz: por ejemplo, `dot -Tsvg docs/c4/01-contexto.dot -o docs/c4/01-contexto.svg`. La guía formal incluye una lectura del mismo modelo. Referencia: [Modelo C4 de Simon Brown](https://c4model.com/diagrams).
