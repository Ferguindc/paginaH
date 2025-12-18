// API Configuration
const API_CONFIG = {
  // Usando la API de Hentai Ocean - No requiere API Key
  HENTAI_OCEAN_BASE_URL: 'https://hentaiocean.com',
  RSS_FEED_URL: 'https://hentaiocean.com/rss.xml',
  // Proxy CORS para RSS
  CORS_PROXY: 'https://api.allorigins.win/raw?url=',
};

// State Management
const state = {
  videos: [],
  series: [],
  filteredSeries: [],
  currentCategory: 'all',
  searchQuery: '',
  isLoading: false,
  viewMode: 'series', // 'series' o 'single'
  currentSeries: null,
};

// DOM Elements
const elements = {
  videoGrid: document.getElementById('videoGrid'),
  loading: document.getElementById('loading'),
  error: document.getElementById('error'),
  searchInput: document.getElementById('searchInput'),
  searchBtn: document.getElementById('searchBtn'),
  chips: document.querySelectorAll('.chip'),
  menuBtn: document.getElementById('menuBtn'),
  sidebar: document.getElementById('sidebar'),
  modal: document.getElementById('videoModal'),
  videoPlayer: document.getElementById('videoPlayer'),
  closeModal: document.getElementById('closeModal'),
  modalTitle: document.getElementById('modalTitle'),
  modalViews: document.getElementById('modalViews'),
  modalDate: document.getElementById('modalDate'),
  modalChannel: document.getElementById('modalChannel'),
  modalDescription: document.getElementById('modalDescription'),
  modalAvatar: document.getElementById('modalAvatar'),
};

// Initialize App
async function init() {
  console.log('Iniciando aplicación...');
  setupEventListeners();
  console.log('Event listeners configurados');
  await fetchVideos();
  console.log('Videos obtenidos:', state.videos.length);
  groupVideosBySeries();
  console.log('Series agrupadas:', state.series.length);
  renderSeries();
  console.log('Series renderizadas');
}

// Setup Event Listeners
function setupEventListeners() {
  // Search functionality
  elements.searchBtn.addEventListener('click', handleSearch);
  elements.searchInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
      handleSearch();
    }
  });
  
  // Búsqueda en tiempo real mientras escribe
  elements.searchInput.addEventListener('input', (e) => {
    const query = e.target.value.trim();
    if (query.length === 0) {
      clearSearch();
    } else if (query.length >= 2) {
      // Búsqueda automática después de 2 caracteres
      handleSearch();
    }
  });

  // Category chips
  elements.chips.forEach(chip => {
    chip.addEventListener('click', () => {
      elements.chips.forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      state.currentCategory = chip.dataset.category;
      if (state.viewMode === 'series') {
        filterSeries();
      } else {
        backToSeries();
      }
    });
  });

  // Sidebar toggle
  elements.menuBtn.addEventListener('click', () => {
    elements.sidebar.classList.toggle('show');
  });

  // Modal controls
  elements.closeModal.addEventListener('click', closeVideoModal);
  elements.modal.addEventListener('click', (e) => {
    if (e.target === elements.modal) {
      closeVideoModal();
    }
  });

  // Close modal with Escape key
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && elements.modal.classList.contains('show')) {
      closeVideoModal();
    }
  });
}

// Fetch Videos from API
async function fetchVideos(query = '') {
  state.isLoading = true;
  showLoading(true);
  hideError();

  try {
    const response = await fetchFromHentaiOcean(query);
    console.log('Videos cargados:', response.length);
    state.videos = response;
    
    if (response.length === 0) {
      showError();
    }
  } catch (error) {
    console.error('Error fetching videos:', error);
    showError();
    // Intentar cargar videos de ejemplo como fallback
    state.videos = getExampleVideos(query);
  } finally {
    state.isLoading = false;
    showLoading(false);
  }
}

// Agrupar videos por serie
function groupVideosBySeries() {
  const seriesMap = new Map();
  
  state.videos.forEach(video => {
    // Extraer nombre de la serie (sin "Episode X" o "Episodio X")
    const seriesName = video.title
      .replace(/\s*-?\s*Episode\s+\d+/gi, '')
      .replace(/\s*-?\s*Episodio\s+\d+/gi, '')
      .replace(/\s*-?\s*EP\s*\.?\s*\d+/gi, '')
      .trim();
    
    if (!seriesMap.has(seriesName)) {
      // Usar cover vertical en lugar de thumbnail horizontal
      const coverUrl = `https://hentaiocean.com/assets/optcover/${video.slug.replace(/-\d+$/, '')}.jpg`;
      
      seriesMap.set(seriesName, {
        name: seriesName,
        slug: video.slug.replace(/-\d+$/, ''),
        episodes: [],
        thumbnail: video.thumbnail,
        cover: coverUrl, // Cover vertical para la tarjeta principal
        description: video.description,
        category: video.category,
        channel: video.channel,
        totalViews: 0,
        latestDate: video.publishedAt,
      });
    }
    
    const series = seriesMap.get(seriesName);
    series.episodes.push(video);
    series.totalViews += video.views;
    
    // Actualizar fecha más reciente
    if (new Date(video.publishedAt) > new Date(series.latestDate)) {
      series.latestDate = video.publishedAt;
    }
  });
  
  // Ordenar episodios de cada serie
  seriesMap.forEach(series => {
    series.episodes.sort((a, b) => {
      const numA = extractEpisodeNumber(a.title);
      const numB = extractEpisodeNumber(b.title);
      return numA - numB;
    });
  });
  
  state.series = Array.from(seriesMap.values());
  state.filteredSeries = state.series;
}

// Extraer número de episodio del título
function extractEpisodeNumber(title) {
  const match = title.match(/Episode\s+(\d+)|Episodio\s+(\d+)|EP\s*\.?\s*(\d+)/i);
  return match ? parseInt(match[1] || match[2] || match[3]) : 1;
}

// Fetch from Hentai Ocean RSS Feed
async function fetchFromHentaiOcean(searchQuery = '') {
  try {
    // Intentar obtener el RSS feed usando proxy CORS
    const rssUrl = encodeURIComponent(API_CONFIG.RSS_FEED_URL);
    const response = await fetch(`${API_CONFIG.CORS_PROXY}${rssUrl}`);
    
    if (!response.ok) {
      console.warn('RSS feed falló, usando datos de ejemplo');
      return getExampleVideos(searchQuery);
    }
    
    const xmlText = await response.text();
    const parser = new DOMParser();
    const xmlDoc = parser.parseFromString(xmlText, 'text/xml');
    
    // Verificar si hay error de parsing
    const parserError = xmlDoc.querySelector('parsererror');
    if (parserError) {
      console.warn('Error parseando RSS, usando datos de ejemplo');
      return getExampleVideos(searchQuery);
    }
    
    // Parsear los items del RSS
    const items = xmlDoc.querySelectorAll('item');
    const videos = [];
    
    if (items.length === 0) {
      console.warn('No se encontraron items en RSS, usando datos de ejemplo');
      return getExampleVideos(searchQuery);
    }
    
    items.forEach(item => {
      const title = item.querySelector('title')?.textContent || '';
      const link = item.querySelector('link')?.textContent || '';
      const description = item.querySelector('description')?.textContent || '';
      const pubDate = item.querySelector('pubDate')?.textContent || '';
      
      // Extraer el slug de la URL
      const slug = link.split('/watch/')[1] || '';
      
      if (slug) {
        // Buscar la categoría en la descripción o título
        let category = 'entertainment';
        const titleLower = title.toLowerCase();
        const descLower = description.toLowerCase();
        
        if (titleLower.includes('milf') || descLower.includes('milf')) category = 'milf';
        else if (titleLower.includes('school') || descLower.includes('school')) category = 'education';
        else if (titleLower.includes('fantasy') || descLower.includes('fantasy')) category = 'entertainment';
        else if (titleLower.includes('romance') || descLower.includes('romance')) category = 'romance';
        else if (titleLower.includes('action') || descLower.includes('action')) category = 'action';
        
        videos.push({
          id: slug,
          title: title,
          description: description.replace(/<[^>]*>/g, '').substring(0, 200),
          thumbnail: `https://hentaiocean.com/thumbnail/${slug}.webp`,
          channel: 'Hentai Ocean',
          publishedAt: pubDate || new Date().toISOString(),
          views: Math.floor(Math.random() * 500000) + 10000,
          duration: '20:00',
          category: category,
          slug: slug,
        });
      }
    });
    
    // Si no hay videos, usar ejemplos
    if (videos.length === 0) {
      return getExampleVideos(searchQuery);
    }
    
    // Filtrar por búsqueda si hay query
    if (searchQuery) {
      const filtered = videos.filter(video => 
        video.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        video.description.toLowerCase().includes(searchQuery.toLowerCase())
      );
      return filtered.length > 0 ? filtered : videos;
    }
    
    return videos;
  } catch (error) {
    console.error('Error en fetchFromHentaiOcean:', error);
    // Usar datos de ejemplo en caso de error
    return getExampleVideos(searchQuery);
  }
}

// Datos de ejemplo para demostración
function getExampleVideos(searchQuery = '') {
  // Lista base de videos
  const baseVideos = [
    { slug: 'my-mother-1', title: 'My Mother - Episode 1', category: 'milf', views: 245000 },
    { slug: 'my-mother-2', title: 'My Mother - Episode 2', category: 'milf', views: 198000 },
    { slug: 'overflow-1', title: 'Overflow - Episode 1', category: 'romance', views: 567000 },
    { slug: 'overflow-2', title: 'Overflow - Episode 2', category: 'romance', views: 512000 },
    { slug: 'mankitsu-happening-1', title: 'Mankitsu Happening - Episode 1', category: 'entertainment', views: 890000 },
    { slug: 'mankitsu-happening-2', title: 'Mankitsu Happening - Episode 2', category: 'entertainment', views: 765000 },
    { slug: 'mankitsu-happening-3', title: 'Mankitsu Happening - Episode 3', category: 'entertainment', views: 654000 },
    { slug: 'resort-boin-1', title: 'Resort Boin - Episode 1', category: 'milf', views: 423000 },
    { slug: 'resort-boin-2', title: 'Resort Boin - Episode 2', category: 'milf', views: 389000 },
    { slug: 'oni-chichi-1', title: 'Oni Chichi - Episode 1', category: 'entertainment', views: 734000 },
    { slug: 'oni-chichi-2', title: 'Oni Chichi - Episode 2', category: 'entertainment', views: 698000 },
    { slug: 'oni-chichi-rebuild-1', title: 'Oni Chichi Rebuild - Episode 1', category: 'entertainment', views: 523000 },
    { slug: 'discipline-1', title: 'Discipline - Episode 1', category: 'education', views: 512000 },
    { slug: 'discipline-2', title: 'Discipline - Episode 2', category: 'education', views: 487000 },
    { slug: 'bible-black-1', title: 'Bible Black - Episode 1', category: 'action', views: 923000 },
    { slug: 'bible-black-2', title: 'Bible Black - Episode 2', category: 'action', views: 876000 },
    { slug: 'kanojo-x-kanojo-x-kanojo-1', title: 'Kanojo x Kanojo x Kanojo - Episode 1', category: 'romance', views: 645000 },
    { slug: 'kanojo-x-kanojo-x-kanojo-2', title: 'Kanojo x Kanojo x Kanojo - Episode 2', category: 'romance', views: 598000 },
    { slug: 'lovely-heart-1', title: 'Lovely Heart - Episode 1', category: 'romance', views: 378000 },
    { slug: 'taboo-charming-mother-1', title: 'Taboo Charming Mother - Episode 1', category: 'milf', views: 812000 },
    { slug: 'taboo-charming-mother-2', title: 'Taboo Charming Mother - Episode 2', category: 'milf', views: 745000 },
    { slug: 'night-shift-nurses-1', title: 'Night Shift Nurses - Episode 1', category: 'action', views: 456000 },
    { slug: 'night-shift-nurses-2', title: 'Night Shift Nurses - Episode 2', category: 'action', views: 412000 },
    { slug: 'rance-1', title: 'Rance - Episode 1', category: 'action', views: 689000 },
    { slug: 'rance-2', title: 'Rance - Episode 2', category: 'action', views: 634000 },
    { slug: 'yokosou-sukebe-elf-no-mori-e-1', title: 'Yokosou Sukebe Elf no Mori e - Episode 1', category: 'entertainment', views: 534000 },
    { slug: 'yokosou-sukebe-elf-no-mori-e-2', title: 'Yokosou Sukebe Elf no Mori e - Episode 2', category: 'entertainment', views: 487000 },
    { slug: 'toshi-densetsu-1', title: 'Toshi Densetsu - Episode 1', category: 'action', views: 398000 },
    { slug: 'toshi-densetsu-2', title: 'Toshi Densetsu - Episode 2', category: 'action', views: 356000 },
    { slug: 'princess-lover-1', title: 'Princess Lover - Episode 1', category: 'romance', views: 723000 },
    { slug: 'princess-lover-2', title: 'Princess Lover - Episode 2', category: 'romance', views: 689000 },
    { slug: 'mizugi-kanojo-1', title: 'Mizugi Kanojo - Episode 1', category: 'romance', views: 445000 },
    { slug: 'mizugi-kanojo-2', title: 'Mizugi Kanojo - Episode 2', category: 'romance', views: 412000 },
    { slug: 'sei-yariman-sisters-pakopako-nikki-1', title: 'Sei Yariman Sisters Pakopako Nikki - Episode 1', category: 'entertainment', views: 567000 },
    { slug: 'sei-yariman-sisters-pakopako-nikki-2', title: 'Sei Yariman Sisters Pakopako Nikki - Episode 2', category: 'entertainment', views: 523000 },
    { slug: 'euphoria-1', title: 'Euphoria - Episode 1', category: 'action', views: 789000 },
    { slug: 'euphoria-2', title: 'Euphoria - Episode 2', category: 'action', views: 745000 },
    { slug: 'shoujo-ramune-1', title: 'Shoujo Ramune - Episode 1', category: 'entertainment', views: 823000 },
    { slug: 'shoujo-ramune-2', title: 'Shoujo Ramune - Episode 2', category: 'entertainment', views: 776000 },
    { slug: 'baku-ane-otouto-shibocchau-zo-1', title: 'Baku Ane Otouto Shibocchau zo - Episode 1', category: 'entertainment', views: 612000 },
    { slug: 'baku-ane-otouto-shibocchau-zo-2', title: 'Baku Ane Otouto Shibocchau zo - Episode 2', category: 'entertainment', views: 578000 },
    { slug: 'きみはぐ-1', title: 'Kimihagu - Episode 1', category: 'romance', views: 456000 },
    { slug: 'dropout-1', title: 'Dropout - Episode 1', category: 'education', views: 678000 },
    { slug: 'dropout-2', title: 'Dropout - Episode 2', category: 'education', views: 623000 },
    { slug: 'oyakodon-oppai-tokumori-bonyuu-tsuyudaku-de-1', title: 'Oyakodon Oppai Tokumori Bonyuu - Episode 1', category: 'milf', views: 734000 },
    { slug: 'oyakodon-oppai-tokumori-bonyuu-tsuyudaku-de-2', title: 'Oyakodon Oppai Tokumori Bonyuu - Episode 2', category: 'milf', views: 689000 },
    { slug: 'boshi-soukan-1', title: 'Boshi Soukan - Episode 1', category: 'milf', views: 598000 },
    { slug: 'boshi-soukan-2', title: 'Boshi Soukan - Episode 2', category: 'milf', views: 556000 },
    { slug: 'stringendo-1', title: 'Stringendo - Episode 1', category: 'romance', views: 487000 },
    { slug: 'stringendo-2', title: 'Stringendo - Episode 2', category: 'romance', views: 445000 },
    { slug: 'tropical-kiss-1', title: 'Tropical Kiss - Episode 1', category: 'romance', views: 523000 },
    { slug: 'tropical-kiss-2', title: 'Tropical Kiss - Episode 2', category: 'romance', views: 489000 },
    { slug: 'koukai-benjo-1', title: 'Koukai Benjo - Episode 1', category: 'action', views: 612000 },
    { slug: 'koukai-benjo-2', title: 'Koukai Benjo - Episode 2', category: 'action', views: 578000 },
    { slug: 'tsugou-no-yoi-sexfriend-1', title: 'Tsugou no Yoi Sexfriend - Episode 1', category: 'romance', views: 534000 },
    { slug: 'tsugou-no-yoi-sexfriend-2', title: 'Tsugou no Yoi Sexfriend - Episode 2', category: 'romance', views: 498000 },
    { slug: 'eroge-h-mo-game-mo-kaihatsu-zanmai-1', title: 'Eroge H mo Game mo Kaihatsu Zanmai - Episode 1', category: 'entertainment', views: 645000 },
    { slug: 'eroge-h-mo-game-mo-kaihatsu-zanmai-2', title: 'Eroge H mo Game mo Kaihatsu Zanmai - Episode 2', category: 'entertainment', views: 612000 },
    { slug: 'accelerando-1', title: 'Accelerando - Episode 1', category: 'romance', views: 456000 },
    { slug: 'accelerando-2', title: 'Accelerando - Episode 2', category: 'romance', views: 423000 },
    { slug: 'taimanin-asagi-1', title: 'Taimanin Asagi - Episode 1', category: 'action', views: 823000 },
    { slug: 'taimanin-asagi-2', title: 'Taimanin Asagi - Episode 2', category: 'action', views: 789000 },
    { slug: 'taimanin-asagi-3', title: 'Taimanin Asagi - Episode 3', category: 'action', views: 745000 },
    { slug: 'swing-out-sisters-1', title: 'Swing Out Sisters - Episode 1', category: 'entertainment', views: 567000 },
    { slug: 'swing-out-sisters-2', title: 'Swing Out Sisters - Episode 2', category: 'entertainment', views: 523000 },
    { slug: 'koikishi-purely-kiss-1', title: 'Koikishi Purely Kiss - Episode 1', category: 'romance', views: 489000 },
    { slug: 'koikishi-purely-kiss-2', title: 'Koikishi Purely Kiss - Episode 2', category: 'romance', views: 445000 },
    { slug: 'marshmallow-imouto-succubus-1', title: 'Marshmallow Imouto Succubus - Episode 1', category: 'entertainment', views: 598000 },
    { slug: 'marshmallow-imouto-succubus-2', title: 'Marshmallow Imouto Succubus - Episode 2', category: 'entertainment', views: 556000 },
    { slug: 'kyonyuu-fantasy-1', title: 'Kyonyuu Fantasy - Episode 1', category: 'action', views: 723000 },
    { slug: 'kyonyuu-fantasy-2', title: 'Kyonyuu Fantasy - Episode 2', category: 'action', views: 689000 },
    { slug: 'energy-kyouka-1', title: 'Energy Kyouka - Episode 1', category: 'action', views: 512000 },
    { slug: 'energy-kyouka-2', title: 'Energy Kyouka - Episode 2', category: 'action', views: 478000 },
    { slug: 'harem-time-1', title: 'Harem Time - Episode 1', category: 'entertainment', views: 634000 },
    { slug: 'harem-time-2', title: 'Harem Time - Episode 2', category: 'entertainment', views: 598000 },
  ];

  // Generar datos completos para cada video
  const exampleVideos = baseVideos.map((video, index) => {
    const dates = [
      '2023-09-27', '2023-10-15', '2023-11-08', '2023-12-20',
      '2024-01-05', '2024-01-20', '2024-02-10', '2024-02-25',
      '2024-03-05', '2024-03-15', '2024-04-02', '2024-04-18',
      '2024-05-10', '2024-05-28', '2024-06-12', '2024-06-30',
      '2024-07-15', '2024-08-01', '2024-08-20', '2024-09-05',
      '2024-09-22', '2024-10-08', '2024-10-25', '2024-11-12',
      '2024-11-28', '2024-12-05', '2024-12-15', '2025-01-02',
    ];
    
    const durations = ['20:15', '22:30', '24:45', '26:00', '28:30', '30:00', '18:45', '25:20', '27:15', '29:00'];
    
    const descriptions = [
      'An incredible story filled with passion and romance...',
      'Experience an unforgettable adventure in this exciting episode...',
      'The story continues with more surprises and intense moments...',
      'A captivating tale that will keep you on the edge of your seat...',
      'Discover what happens next in this thrilling continuation...',
      'An emotional journey through love, desire, and fantasy...',
      'The plot thickens as new characters enter the scene...',
      'A masterpiece of storytelling and visual artistry...',
      'Don\'t miss this incredible episode full of surprises...',
      'The saga continues with more drama and excitement...',
    ];

    return {
      id: video.slug,
      title: video.title,
      description: descriptions[index % descriptions.length],
      thumbnail: `https://hentaiocean.com/thumbnail/${video.slug}.webp`,
      channel: 'Hentai Ocean',
      publishedAt: dates[index % dates.length],
      views: video.views,
      duration: durations[index % durations.length],
      category: video.category,
      slug: video.slug,
    };
  });

  // Filtrar por búsqueda si hay query
  if (searchQuery) {
    const filtered = exampleVideos.filter(video => 
      video.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      video.description.toLowerCase().includes(searchQuery.toLowerCase())
    );
    return filtered.length > 0 ? filtered : exampleVideos;
  }
  
  return exampleVideos;
}



// Render Recently Added Episodes
function renderRecentEpisodes() {
  const recentSection = document.getElementById('recentSection');
  const recentGrid = document.getElementById('recentGrid');
  
  // Obtener los últimos 15 episodios
  const recentVideos = [...state.videos]
    .sort((a, b) => new Date(b.publishedAt) - new Date(a.publishedAt))
    .slice(0, 15);
  
  if (recentVideos.length > 0 && !state.searchQuery) {
    recentSection.style.display = 'block';
    recentGrid.innerHTML = '';
    
    recentVideos.forEach(video => {
      const episodeCard = createEpisodeCard(video);
      recentGrid.appendChild(episodeCard);
    });
  } else {
    recentSection.style.display = 'none';
  }
}

// Crear tarjeta de episodio individual
function createEpisodeCard(video) {
  const card = document.createElement('div');
  card.className = 'video-card';
  card.onclick = () => openVideoModal(video);
  
  // Usar cover vertical para episodios también
  const coverUrl = `https://hentaiocean.com/assets/optcover/${video.slug.replace(/-\d+$/, '')}.jpg`;
  
  card.innerHTML = `
    <div class="video-thumbnail">
      <img src="${coverUrl}" alt="${video.title}" onerror="this.src='https://via.placeholder.com/200x300/1a1a1a/666?text=No+Image'">
      <div class="video-duration">${video.duration || 'HD'}</div>
      <div class="play-overlay">
        <svg viewBox="0 0 24 24" width="48" height="48">
          <path fill="white" d="M8 5v14l11-7z"/>
        </svg>
      </div>
    </div>
    <div class="video-details">
      <h3 class="video-title">${video.title}</h3>
      <p class="video-channel">${video.channel || 'Hentai Ocean'}</p>
      <div class="video-meta">
        <span>${formatViews(video.views)} vistas</span>
        <span>•</span>
        <span>${formatDate(video.publishedAt)}</span>
      </div>
    </div>
  `;
  
  return card;
}

// Render Series (Vista principal)
function renderSeries() {
  elements.videoGrid.innerHTML = '';
  
  const seriesToRender = state.filteredSeries;
  
  // Mostrar/ocultar sección de recientes
  renderRecentEpisodes();
  
  if (seriesToRender.length === 0) {
    const noResultsMessage = state.searchQuery 
      ? `No se encontraron resultados para "${state.searchQuery}"` 
      : 'No se encontraron series en esta categoría';
    
    elements.videoGrid.innerHTML = `
      <div style="grid-column: 1/-1; text-align: center; padding: 60px 20px;">
        <svg viewBox="0 0 24 24" width="64" height="64" style="opacity: 0.3; margin-bottom: 16px;">
          <path fill="currentColor" d="M15.5 14h-.79l-.28-.27C15.41 12.59 16 11.11 16 9.5 16 5.91 13.09 3 9.5 3S3 5.91 3 9.5 5.91 16 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z"/>
        </svg>
        <p style="color: var(--text-secondary); font-size: 18px; margin-bottom: 8px;">${noResultsMessage}</p>
        ${state.searchQuery ? '<button onclick="clearSearch()" style="padding: 10px 20px; background: var(--primary-color); color: white; border: none; border-radius: 20px; cursor: pointer; font-size: 14px; margin-top: 16px;">Limpiar búsqueda</button>' : ''}
      </div>
    `;
    return;
  }

  // Render todas las series
  seriesToRender.forEach(series => {
    const seriesCard = createSeriesCard(series);
    elements.videoGrid.appendChild(seriesCard);
  });
  
  // Mostrar contador de resultados si hay búsqueda activa
  if (state.searchQuery) {
    const counter = document.createElement('p');
    counter.style.cssText = 'grid-column: 1/-1; text-align: center; color: var(--text-secondary); font-size: 14px; margin-bottom: 16px;';
    counter.textContent = `Se encontraron ${seriesToRender.length} serie${seriesToRender.length !== 1 ? 's' : ''} para "${state.searchQuery}"`;
    elements.videoGrid.insertBefore(counter, elements.videoGrid.firstChild);
  }
}

// Render Single Series (Vista de episodios)
function renderSingleSeries(series) {
  state.currentSeries = series;
  state.viewMode = 'single';
  
  elements.videoGrid.innerHTML = '';
  
  // Header de la serie
  const header = document.createElement('div');
  header.className = 'series-header';
  header.innerHTML = `
    <button class="back-btn" onclick="backToSeries()">
      <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
        <path d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z"/>
      </svg>
      Volver a series
    </button>
    <div class="series-info">
      <img src="${series.thumbnail}" alt="${series.name}" class="series-cover" onerror="this.src='https://via.placeholder.com/300x450/333/fff?text=${encodeURIComponent(series.name)}'">
      <div class="series-details">
        <h1 class="series-title">${series.name}</h1>
        <p class="series-meta">
          <span class="episode-count">${series.episodes.length} episodio${series.episodes.length !== 1 ? 's' : ''}</span>
          <span> • </span>
          <span>${formatNumber(series.totalViews)} visualizaciones totales</span>
          <span> • </span>
          <span>${formatDate(series.latestDate)}</span>
        </p>
        <p class="series-description">${series.description}</p>
        <div class="series-categories">
          <span class="category-badge">${getCategoryName(series.category)}</span>
        </div>
      </div>
    </div>
  `;
  
  elements.videoGrid.appendChild(header);
  
  // Lista de episodios
  const episodesTitle = document.createElement('h2');
  episodesTitle.className = 'episodes-title';
  episodesTitle.textContent = 'Episodios';
  elements.videoGrid.appendChild(episodesTitle);
  
  series.episodes.forEach(episode => {
    const episodeCard = createVideoCard(episode);
    elements.videoGrid.appendChild(episodeCard);
  });
}

// Create Series Card
function createSeriesCard(series) {
  const card = document.createElement('div');
  card.className = 'video-card series-card';
  
  const formattedViews = formatNumber(series.totalViews);
  const formattedDate = formatDate(series.latestDate);
  
  // Verificar si es nuevo
  const isNew = isRecentVideo(series.latestDate);
  const newBadge = isNew ? '<span class="new-badge">NUEVO</span>' : '';
  
  card.innerHTML = `
    <div class="video-thumbnail">
      <img src="${series.thumbnail}" alt="${series.name}" loading="lazy" onerror="this.src='https://via.placeholder.com/480x270/333/fff?text=${encodeURIComponent(series.name)}'">
      <span class="video-duration">${series.episodes.length} EP</span>
      ${newBadge}
      <div class="series-overlay">
        <svg width="48" height="48" viewBox="0 0 24 24" fill="white" style="opacity: 0.9;">
          <path d="M8 5v14l11-7z"/>
        </svg>
      </div>
    </div>
    <div class="video-details">
      <div class="channel-avatar">H</div>
      <div class="video-metadata">
        <h3 class="video-title">${series.name}</h3>
        <p class="video-channel">Hentai Ocean</p>
        <div class="video-stats">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" style="opacity: 0.7;">
            <path d="M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5c-1.73-4.39-6-7.5-11-7.5zM12 17c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5zm0-8c-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3-1.34-3-3-3z"/>
          </svg>
          <span>${formattedViews}</span>
          <span style="opacity: 0.5;"> • </span>
          <span>${formattedDate}</span>
        </div>
      </div>
    </div>
  `;
  
  card.addEventListener('click', () => renderSingleSeries(series));
  
  return card;
}

// Create Video Card (para vista de episodios)
function createVideoCard(video) {
  const card = document.createElement('div');
  card.className = 'video-card';
  
  const channelInitial = video.channel ? video.channel.charAt(0).toUpperCase() : 'H';
  const formattedViews = formatNumber(video.views || 0);
  const formattedDate = formatDate(video.publishedAt);
  
  const thumbnailUrl = video.thumbnail || `https://via.placeholder.com/480x270/333/fff?text=${encodeURIComponent(video.title.substring(0, 20))}`;
  
  const isNew = isRecentVideo(video.publishedAt);
  const newBadge = isNew ? '<span class="new-badge">NUEVO</span>' : '';
  
  const episodeMatch = video.title.match(/Episode (\d+)|Episodio (\d+)/i);
  const episodeNum = episodeMatch ? (episodeMatch[1] || episodeMatch[2]) : null;
  const episodeBadge = episodeNum ? `<span class="episode-badge">EP ${episodeNum}</span>` : '';
  
  card.innerHTML = `
    <div class="video-thumbnail">
      <img src="${thumbnailUrl}" alt="${video.title}" loading="lazy" onerror="this.src='https://via.placeholder.com/480x270/333/fff?text=Video'">
      <span class="video-duration">${video.duration || '20:00'}</span>
      ${newBadge}
      ${episodeBadge}
    </div>
    <div class="video-details">
      <div class="channel-avatar">${channelInitial}</div>
      <div class="video-metadata">
        <h3 class="video-title">${video.title}</h3>
        <p class="video-channel">${video.channel || 'Hentai Ocean'}</p>
        <div class="video-stats">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" style="opacity: 0.7;">
            <path d="M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5c-1.73-4.39-6-7.5-11-7.5zM12 17c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5zm0-8c-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3-1.34-3-3-3z"/>
          </svg>
          <span>${formattedViews}</span>
          <span style="opacity: 0.5;"> • </span>
          <span>${formattedDate}</span>
        </div>
      </div>
    </div>
  `;
  
  card.addEventListener('click', () => openVideoModal(video));
  
  return card;
}

// Helpers
function isRecentVideo(dateString) {
  const videoDate = new Date(dateString);
  const now = new Date();
  const diffDays = Math.ceil((now - videoDate) / (1000 * 60 * 60 * 24));
  return diffDays <= 7;
}

function getCategoryName(category) {
  const categories = {
    'milf': 'MILF',
    'education': 'Escolar',
    'entertainment': 'Fantasía',
    'romance': 'Romance',
    'action': 'Acción',
  };
  return categories[category] || category.toUpperCase();
}

// Volver a la vista de series
function backToSeries() {
  state.viewMode = 'series';
  state.currentSeries = null;
  filterSeries();
}

// Open Video Modal
function openVideoModal(video) {
  elements.modal.classList.add('show');
  document.body.style.overflow = 'hidden';
  
  // Configurar el reproductor con el video usando el embed de Hentai Ocean
  const videoUrl = `https://hentaiocean.com/embed/${video.slug || video.id}`;
  elements.videoPlayer.src = videoUrl;
  
  // Rellenar información del video
  elements.modalTitle.textContent = video.title;
  elements.modalViews.textContent = `${formatNumber(video.views)} visualizaciones`;
  elements.modalDate.textContent = formatDate(video.publishedAt);
  elements.modalChannel.textContent = video.channel;
  elements.modalDescription.textContent = video.description;
  elements.modalAvatar.textContent = video.channel.charAt(0).toUpperCase();
}

// Close Video Modal
function closeVideoModal() {
  elements.modal.classList.remove('show');
  document.body.style.overflow = '';
  elements.videoPlayer.src = '';
}

// Handle Search
function handleSearch() {
  const query = elements.searchInput.value.trim().toLowerCase();
  state.searchQuery = query;
  
  if (!query) {
    clearSearch();
    return;
  }
  
  filterSeries();
  
  // Scroll al inicio del grid
  elements.videoGrid.scrollIntoView({ behavior: 'smooth' });
}

// Clear Search
function clearSearch() {
  elements.searchInput.value = '';
  state.searchQuery = '';
  filterSeries();
}

// Filter Series
function filterSeries() {
  let filtered = state.series;
  
  // Aplicar filtro de categoría
  if (state.currentCategory !== 'all') {
    filtered = filtered.filter(series => series.category === state.currentCategory);
  }
  
  // Aplicar filtro de búsqueda si existe
  if (state.searchQuery) {
    const query = state.searchQuery.toLowerCase();
    filtered = filtered.filter(series => 
      series.name.toLowerCase().includes(query) ||
      series.description.toLowerCase().includes(query)
    );
  }
  
  state.filteredSeries = filtered;
  renderSeries();
}

// Utility Functions
function showLoading(show) {
  elements.loading.style.display = show ? 'flex' : 'none';
}

function showError() {
  elements.error.style.display = 'block';
}

function hideError() {
  elements.error.style.display = 'none';
}

function formatNumber(num) {
  if (num >= 1000000) {
    return (num / 1000000).toFixed(1) + 'M';
  }
  if (num >= 1000) {
    return (num / 1000).toFixed(1) + 'K';
  }
  return num.toString();
}

function formatDate(dateString) {
  const date = new Date(dateString);
  const now = new Date();
  const diffTime = Math.abs(now - date);
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  
  if (diffDays < 1) return 'Hoy';
  if (diffDays < 2) return 'Ayer';
  if (diffDays < 7) return `Hace ${diffDays} días`;
  if (diffDays < 30) return `Hace ${Math.floor(diffDays / 7)} semanas`;
  if (diffDays < 365) return `Hace ${Math.floor(diffDays / 30)} meses`;
  return `Hace ${Math.floor(diffDays / 365)} años`;
}

// Exponer funciones globalmente para uso en HTML inline
window.clearSearch = clearSearch;
window.backToSeries = backToSeries;

// Start the application
init();
