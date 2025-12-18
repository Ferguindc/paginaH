# Hentai Ocean - Aplicación de Videos

Aplicación web moderna construida con Vite y JavaScript vanilla para mostrar y reproducir videos desde la API de Hentai Ocean con una interfaz inspirada en YouTube.

## 🚀 Características

- ✨ Interfaz moderna estilo YouTube
- 🎥 Reproductor de videos integrado con Hentai Ocean
- 🔍 Búsqueda de videos en tiempo real
- 📱 Diseño responsive (móvil, tablet, desktop)
- 🎨 Tema oscuro
- 🏷️ Filtros por categoría
- ⚡ Carga rápida con Vite
- 🔄 Integración completa con Hentai Ocean API

## 📋 Requisitos Previos

- Node.js (versión 16 o superior)
- npm o yarn

## 🛠️ Instalación

1. Instala las dependencias:
```bash
npm install
```

2. La aplicación está lista para usar - no requiere configuración adicional ya que la API de Hentai Ocean es pública y no necesita API Key.

## 🚀 Uso

### Modo desarrollo
```bash
npm run dev
```
La aplicación se abrirá automáticamente en `http://localhost:3000`

### Construir para producción
```bash
npm run build
```
Los archivos optimizados se generarán en la carpeta `dist/`

### Vista previa de producción
```bash
npm run preview
```

## 🎯 API Utilizada

### Hentai Ocean API
La aplicación utiliza la API pública de Hentai Ocean para obtener y reproducir videos:
- **RSS Feed**: Obtiene todos los videos disponibles desde `https://hentaiocean.com/rss.xml`
- **Embed Player**: Reproduce videos usando el sistema de embed de Hentai Ocean
- **Thumbnails**: Muestra miniaturas optimizadas en formato WebP
- **Sin API Key**: No requiere autenticación ni registro

### Características de la API
- Acceso gratuito y público
- Videos en alta calidad
- Reproducción mediante iframe integrado
- Metadatos completos (título, descripción, fecha, etc.)

## 📁 Estructura del Proyecto

```
paginaH/
├── index.html          # Estructura HTML principal
├── style.css           # Estilos de la aplicación
├── main.js             # Lógica de la aplicación
├── package.json        # Dependencias y scripts
├── vite.config.js      # Configuración de Vite
└── README.md           # Este archivo
```

## 🎨 Personalización

### Colores
Edita las variables CSS en `style.css`:
```css
:root {
  --primary-color: #FF0000;
  --bg-color: #0f0f0f;
  --surface-color: #212121;
  /* ... más colores */
}
```

### Categorías
Modifica las categorías en `index.html` o añade nuevas en la sección de chips.

## 📱 Responsive

La aplicación es completamente responsive con breakpoints en:
- Móvil: < 480px
- Tablet: 480px - 768px
- Desktop: > 768px

## 🤝 Contribuir

Las contribuciones son bienvenidas. Por favor:
1. Haz fork del proyecto
2. Crea una rama para tu feature
3. Haz commit de tus cambios
4. Push a la rama
5. Abre un Pull Request

## 📄 Licencia

Este proyecto es de código abierto y está disponible bajo la licencia MIT.

## 🙏 Créditos

- Construido con [Vite](https://vitejs.dev/)
- Videos y API proporcionados por [Hentai Ocean](https://hentaiocean.com/)
- Inspirado en la interfaz de YouTube

## 📞 Soporte

Si encuentras algún problema o tienes preguntas, por favor abre un issue en el repositorio.

---

Hecho con ❤️ usando Vite y JavaScript
