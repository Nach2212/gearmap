# Pendientes por validar con la compañía — GearMap v3

## Fase 1 — Auditoría visual de modelos y materiales (Carro Q8)

- **Cortinas (P1–P4, C1–C4, Trasera):** Alineadas al ras de sus marcos metálicos, con franjas amarillas/negras laterales y escudo de la 8ª Compañía en la cortina trasera. *Validar con la compañía si la posición/diseño de las franjas y el escudo trasero coinciden con el Q8 real.*
- **Motosierra (C2):** Estaba tapada por el nodo duplicado `Derecha2` y tenía el material `Halligan` sin color en el mismo compartimento. Ambos corregidos; las dos motosierras muestran su textura naranja/negra/metálica de origen.
- **8 delantero:** Verificado azul en vista frontal.
- **Auditoría de las 21 herramientas (sin herramientas rosadas ni sin material):**
  - **Con textura o colores propios:** ERA (P1, C1), Extintor de agua + foco (P1), Cono (P1), Maleta puesto de comando (P1), Mochila OSI (P1), Herramientas eléctricas (P2), Generador azul (P3), Ventilador (P4), Bolso de rescate (C1), Tronzadora (C1), Hacha bomberil (C2), Herramientas de entrada forzada (C2: Halligan en acero forjado, TNT amarillo/metal, napoleón texturizado), Motosierra (C2), Bolsa de uniforme (C3), Generador (C4), Cajas de herramientas (C4).
  - **Gris/metal de origen en Unity (intencional, sin textura bitmap):** Carrete eléctrico (P2), Cilindros de aire comprimido (P2, C3), Escalas (Trasera). *Consultar si más adelante conviene agregar detalles/etiquetas de color (ej. franjas o manómetros en cilindros, cables amarillos/naranjos en carretes).*
  - **Objetos visibles sin ficha en `carro-q8.json`:** En P3 hay dos bolsos/cojines azules junto al generador, en P4 hay un carrete en la repisa superior, y en C1 hay una tabla espinal/rescate naranja junto al bolso. *Validar con el maquinista si deben agregarse como herramientas o son parte del mobiliario.*

## Fase 2 — Fichas de herramientas y videos

- **Textos de ejemplo por validar con la compañía (`"estado": "ejemplo"` en `public/carro-q8.json`):**
  - 4 descripciones + usos nuevos: `Cono` (P1), `Bolsa de uniforme` (C3), `Cajas de herramientas` (C4), `Escalas` (Trasera).
  - 10 fichas con `usos` agregados (descripción original intacta): `ERA` (P1 y C1), `Mochila OSI` (P1), `Carrete eléctrico` (P2), `Cilindros de aire comprimido` (P2 y C3), `Herramientas eléctricas` (P2), `Generador` (P3 y C4), `Ventilador` (P4).
- **Videos propios:** La ficha soporta enlaces de YouTube y archivos locales (`.mp4`/`.webm`/`.mov` dentro de `public/video/`, por ejemplo `"video": "video/hacha.mp4"`). Actualmente solo las dos fichas de `ERA` tienen video.
- **Fuentes públicas sugeridas para referencia (no incluidas en la app hasta aprobación de la compañía):**
  - Canal oficial de Bomberos de Chile / Academia Nacional de Bomberos (ANB): https://www.youtube.com/@BomberosdeChileOFICIAL (buscar: *ERA*, *Escalas*, *Control de incendios*).
  - Canal oficial de IFSTA: https://www.youtube.com/@ifstafpp y catálogo *Essentials of Fire Fighting* en https://www.ifsta.org (demostraciones de entrada forzada, escalas y ventilación).

## Fase 3 — Modo Misión (`public/misiones.json`)

- **Misiones de ejemplo incluidas (`"estado": "ejemplo"`):**
  - `entrada-forzada` (*Entrada forzada*): `ERA`, `Herramientas de entrada forzada`, `Hacha bomberil`, `Tronzadora`.
  - `busqueda-rescate` (*Búsqueda y rescate*): `ERA`, `Hacha bomberil`, `Extintor de agua + foco`, `Bolso de rescate`.
- **Por validar con la compañía:** Revisar si las listas de herramientas requeridas coinciden con los procedimientos internos de la 8ª Compañía.
- **Cómo agregar más misiones:** Editar `public/misiones.json` agregando objetos al arreglo `misiones` con `id`, `titulo`, `contexto`, `requeridas` (nombres exactos de herramientas en `carro-q8.json`) y `estado`.

## Fase 4 — Procedimientos interactivos (`public/procedimientos-interactivos.json`)

- **Prototipo incluido (`"estado": "ejemplo"`):** *Búsqueda primaria* (búsqueda orientada por muro con `Mano derecha` y `Mano izquierda`, 7 pasos basados en IFSTA).
- **Por validar con instructores de la compañía:** Revisar la secuencia de pasos, terminología local y coherencia con el documento `itoc-006` (*Búsqueda y rescate*).
- **Extensibilidad:** La estructura de `public/procedimientos-interactivos.json` permite agregar nuevos procedimientos visuales (ej. *Puesto de comando*, *Evaluación de incidentes*) definiendo su `plano` y `pasos` en JSON sin modificar el visor.
