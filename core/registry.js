const svg = (paths) =>
  `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;

export const CATEGORIES = [
  { id: 'pdf', label: 'PDF' },
  { id: 'image', label: 'Image' },
  { id: 'creator', label: 'Creator' },
  { id: 'design', label: 'Design' },
  { id: 'text', label: 'Text' },
  { id: 'converters', label: 'Converters' },
  { id: 'utilities', label: 'Utilities' },
  { id: 'developer', label: 'Developer' }
];

const TOOLS = [
  {
    id: 'merge-pdf',
    name: 'Merge PDF',
    category: 'pdf',
    description: 'Combine multiple PDF files into one document in your browser.',
    keywords: ['pdf', 'merge', 'combine', 'join', 'pages'],
    icon: svg('<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="12" y1="18" x2="12" y2="12"/><line x1="9" y1="15" x2="15" y2="15"/>'),
    load: () => import('../tools/pdf/merge-pdf/tool.js')
  },
  {
    id: 'split-pdf',
    name: 'Split PDF',
    category: 'pdf',
    description: 'Split a PDF into separate files by page ranges or fixed intervals.',
    keywords: ['pdf', 'split', 'extract', 'pages', 'ranges', 'zip'],
    icon: svg('<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><line x1="20" y1="4" x2="8.12" y2="15.88"/><line x1="14.47" y1="14.48" x2="20" y2="20"/><line x1="8.12" y1="8.12" x2="12" y2="12"/>'),
    load: () => import('../tools/pdf/split-pdf/tool.js')
  },
  {
    id: 'organize-pdf',
    name: 'Organize PDF',
    category: 'pdf',
    description: 'Reorder, rotate, delete, duplicate, extract, or insert blank pages.',
    keywords: ['pdf', 'organize', 'reorder', 'rotate', 'delete', 'extract', 'blank', 'duplicate'],
    icon: svg('<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/>'),
    load: () => import('../tools/pdf/organize-pdf/tool.js')
  },
  {
    id: 'images-to-pdf',
    name: 'Images to PDF',
    category: 'pdf',
    description: 'Convert PNG, JPG, WebP, and BMP images into a single PDF.',
    keywords: ['images', 'pdf', 'jpg', 'png', 'webp', 'convert', 'photos'],
    icon: svg('<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/>'),
    load: () => import('../tools/pdf/images-to-pdf/tool.js')
  },
  {
    id: 'pdf-to-images',
    name: 'PDF to Images',
    category: 'pdf',
    description: 'Render PDF pages as PNG, JPEG, or WebP images locally.',
    keywords: ['pdf', 'images', 'png', 'jpg', 'jpeg', 'webp', 'export', 'render'],
    icon: svg('<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><circle cx="10" cy="13" r="1.5"/><path d="M18 19l-3.5-3.5L10 20"/>'),
    load: () => import('../tools/pdf/pdf-to-images/tool.js')
  },
  {
    id: 'watermark-pdf',
    name: 'Watermark PDF',
    category: 'pdf',
    description: 'Add a custom text watermark across PDF pages locally.',
    keywords: ['pdf', 'watermark', 'stamp', 'text', 'confidential', 'draft'],
    icon: svg('<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>'),
    load: () => import('../tools/pdf/watermark-pdf/tool.js')
  },
  {
    id: 'page-numbers-pdf',
    name: 'Page Numbers PDF',
    category: 'pdf',
    description: 'Add customizable page numbers to PDF pages locally.',
    keywords: ['pdf', 'page numbers', 'numbering', 'footer', 'header', 'pagination'],
    icon: svg('<line x1="4" y1="9" x2="20" y2="9"/><line x1="4" y1="15" x2="20" y2="15"/><line x1="10" y1="3" x2="8" y2="21"/><line x1="16" y1="3" x2="14" y2="21"/>'),
    load: () => import('../tools/pdf/page-numbers-pdf/tool.js')
  },
  {
    id: 'compress-pdf',
    name: 'Compress PDF',
    category: 'pdf',
    description: 'Reduce PDF file size locally with lossless or image compression.',
    keywords: ['pdf', 'compress', 'reduce', 'size', 'optimize', 'shrink'],
    icon: svg('<polyline points="4 14 10 14 10 20"/><polyline points="20 10 14 10 14 4"/><line x1="14" y1="10" x2="21" y2="3"/><line x1="3" y1="21" x2="10" y2="14"/>'),
    load: () => import('../tools/pdf/compress-pdf/tool.js')
  },
  {
    id: 'compress-image',
    name: 'Compress Image',
    category: 'image',
    description: 'Compress PNG, JPG, and WebP images locally with size preview.',
    keywords: ['image', 'compress', 'optimize', 'reduce', 'size', 'jpg', 'webp', 'png'],
    icon: svg('<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>'),
    load: () => import('../tools/image/compress-image/tool.js')
  },
  {
    id: 'resize-image',
    name: 'Resize Image',
    category: 'image',
    description: 'Resize images by exact pixels or percentage with aspect ratio lock.',
    keywords: ['image', 'resize', 'scale', 'dimensions', 'width', 'height', 'pixels'],
    icon: svg('<polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/>'),
    load: () => import('../tools/image/resize-image/tool.js')
  },
  {
    id: 'convert-image',
    name: 'Convert Image',
    category: 'image',
    description: 'Convert images between PNG, JPG, WebP, AVIF, and BMP locally.',
    keywords: ['image', 'convert', 'png', 'jpg', 'jpeg', 'webp', 'avif', 'bmp'],
    icon: svg('<polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/>'),
    load: () => import('../tools/image/convert-image/tool.js')
  },
  {
    id: 'crop-image',
    name: 'Crop & Rotate Image',
    category: 'image',
    description: 'Crop, rotate, and flip images with aspect presets locally.',
    keywords: ['image', 'crop', 'rotate', 'flip', 'trim', 'aspect ratio'],
    icon: svg('<path d="M6.13 1L6 16a2 2 0 0 0 2 2h15"/><path d="M1 6.13L16 6a2 2 0 0 1 2 2v15"/>'),
    load: () => import('../tools/image/crop-image/tool.js')
  },
  {
    id: 'metadata-stripper',
    name: 'Strip Image Metadata',
    category: 'image',
    description: 'Remove EXIF, GPS, and camera metadata from images locally.',
    keywords: ['image', 'exif', 'metadata', 'privacy', 'gps', 'strip', 'clean'],
    icon: svg('<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l2 2 4-4"/>'),
    load: () => import('../tools/image/metadata-stripper/tool.js')
  },
  {
    id: 'social-resize',
    name: 'Resize for Reels, Posts and Stories',
    category: 'creator',
    description: 'Resize and crop images for Reels, Stories, posts, and YouTube thumbnails, then download as JPG or PNG.',
    keywords: ['reels', 'story', 'stories', 'instagram', 'social', 'youtube', 'thumbnail', 'post', 'resize', 'crop', '1080', 'creator'],
    icon: svg('<rect x="3" y="3" width="18" height="18" rx="2"/><rect x="8" y="6" width="8" height="12" rx="1"/>'),
    load: () => import('../tools/creator/social-resize/tool.js')
  },
  {
    id: 'carousel-splitter',
    name: 'Carousel Splitter',
    category: 'creator',
    description: 'Split one wide image into 2 to 10 numbered 1080×1350 or 1080×1080 carousel slides, then download slides one by one or all as a ZIP.',
    keywords: ['carousel', 'splitter', 'split', 'instagram', 'slides', 'seamless', 'panorama', 'swipe', 'post', '1080', 'zip', 'creator'],
    icon: svg('<rect x="2.5" y="5" width="5" height="14" rx="1"/><rect x="9.5" y="5" width="5" height="14" rx="1"/><rect x="16.5" y="5" width="5" height="14" rx="1"/>'),
    load: () => import('../tools/creator/carousel-splitter/tool.js')
  },
  {
    id: 'thumbnail-maker',
    name: 'Thumbnail Maker',
    category: 'creator',
    description: 'Create 1280×720 thumbnails with a photo or plain colour background, draggable title and subtitle text, outlines, shadows and layouts. Download PNG or JPG.',
    keywords: ['thumbnail', 'youtube', '1280x720', 'banner', 'title', 'text', 'cover', 'clickbait', 'creator'],
    icon: svg('<rect x="2.5" y="4" width="19" height="16" rx="2"/><path d="M6.5 10h8M6.5 14.5h11"/>'),
    load: () => import('../tools/creator/thumbnail-maker/tool.js')
  },
  {
    id: 'caption-hashtag-counter',
    name: 'Caption and Hashtag Counter',
    category: 'creator',
    description: 'Count characters, words, lines and hashtags live. Check Instagram caption (2,200) and YouTube title (100) limits and spot duplicate hashtags — 100% on your device.',
    keywords: ['caption', 'hashtag', 'counter', 'instagram', 'youtube', 'title', 'character count', 'word count', 'duplicate hashtags', 'social media', 'creator'],
    icon: svg('<line x1="4" y1="9" x2="20" y2="9"/><line x1="4" y1="15" x2="20" y2="15"/><line x1="10" y1="3" x2="8" y2="21"/><line x1="16" y1="3" x2="14" y2="21"/>'),
    load: () => import('../tools/creator/caption-hashtag-counter/tool.js')
  },
  {
    id: 'json-formatter',
    name: 'JSON Formatter',
    category: 'developer',
    description: 'Format, minify, validate, and inspect JSON locally.',
    keywords: ['json', 'format', 'beautify', 'minify', 'validate', 'lint', 'pretty'],
    icon: svg('<path d="M8 3H7a2 2 0 0 0-2 2v5a2 2 0 0 1-2 2 2 2 0 0 1 2 2v5c0 1.1.9 2 2 2h1"/><path d="M16 21h1a2 2 0 0 0 2-2v-5c0-1.1.9-2 2-2a2 2 0 0 1-2-2V5a2 2 0 0 0-2-2h-1"/>'),
    load: () => import('../tools/developer/json-formatter/tool.js')
  },
  {
    id: 'base64',
    name: 'Base64 Encoder / Decoder',
    category: 'developer',
    description: 'Encode and decode UTF-8 text or files to Base64 locally.',
    keywords: ['base64', 'encode', 'decode', 'utf8', 'data url', 'binary'],
    icon: svg('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 8h4"/><path d="M7 12h10"/><path d="M7 16h6"/>'),
    load: () => import('../tools/developer/base64/tool.js')
  },
  {
    id: 'url-encoder',
    name: 'URL Encoder / Decoder',
    category: 'developer',
    description: 'Encode, decode, and parse URLs and query parameters.',
    keywords: ['url', 'encode', 'decode', 'uri', 'percent', 'query', 'params'],
    icon: svg('<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>'),
    load: () => import('../tools/developer/url-encoder/tool.js')
  },
  {
    id: 'uuid-generator',
    name: 'UUID Generator',
    category: 'developer',
    description: 'Generate cryptographically random UUID v4 identifiers in bulk.',
    keywords: ['uuid', 'guid', 'v4', 'id', 'random', 'identifier'],
    icon: svg('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 15V9"/><path d="M11 9h2a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2h-2V9z"/>'),
    load: () => import('../tools/developer/uuid-generator/tool.js')
  },
  {
    id: 'regex-tester',
    name: 'Regex Tester',
    category: 'developer',
    description: 'Test regular expressions with live match highlighting and capture groups.',
    keywords: ['regex', 'regexp', 'regular expression', 'match', 'test', 'replace', 'groups'],
    icon: svg('<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/><path d="M11 8v6"/><path d="M8 11h6"/>'),
    load: () => import('../tools/developer/regex-tester/tool.js')
  },
  {
    id: 'markdown-previewer',
    name: 'Markdown Previewer',
    category: 'developer',
    description: 'Write Markdown and preview formatted HTML safely in your browser.',
    keywords: ['markdown', 'md', 'preview', 'html', 'editor', 'gfm', 'export'],
    icon: svg('<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/>'),
    load: () => import('../tools/developer/markdown-previewer/tool.js')
  },
  {
    id: 'snippet-vault',
    name: 'Snippet Vault',
    category: 'developer',
    description: 'Save, search, edit, copy, and export code snippets in localStorage.',
    keywords: ['snippet', 'vault', 'code', 'notes', 'storage', 'save', 'templates'],
    icon: svg('<polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>'),
    load: () => import('../tools/developer/snippet-vault/tool.js')
  },
  {
    id: 'jwt-decoder',
    name: 'JWT Decoder',
    category: 'developer',
    description: 'Decode JWT headers, payloads, and expiration claims locally.',
    keywords: ['jwt', 'token', 'json web token', 'decode', 'auth', 'claims', 'exp'],
    icon: svg('<path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4"/>'),
    load: () => import('../tools/developer/jwt-decoder/tool.js')
  },
  {
    id: 'color-tool',
    name: 'Color Tool',
    category: 'design',
    description: 'Convert HEX, RGB, and HSL colors, generate shades, and check contrast.',
    keywords: ['color', 'hex', 'rgb', 'hsl', 'palette', 'shades', 'contrast', 'wcag'],
    icon: svg('<circle cx="13.5" cy="6.5" r=".5"/><circle cx="17.5" cy="10.5" r=".5"/><circle cx="8.5" cy="7.5" r=".5"/><circle cx="6.5" cy="12.5" r=".5"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z"/>'),
    load: () => import('../tools/design/color-tool/tool.js')
  },
  {
    id: 'gradient-generator',
    name: 'Gradient Generator',
    category: 'design',
    description: 'Build linear and radial CSS gradients with live preview and presets.',
    keywords: ['gradient', 'css', 'linear', 'radial', 'colors', 'background'],
    icon: svg('<rect x="3" y="3" width="18" height="18" rx="2"/><line x1="3" y1="15" x2="15" y2="3"/><line x1="9" y1="21" x2="21" y2="9"/>'),
    load: () => import('../tools/design/gradient-generator/tool.js')
  },
  {
    id: 'box-shadow',
    name: 'Box Shadow Generator',
    category: 'design',
    description: 'Design CSS box shadows visually with live preview and presets.',
    keywords: ['box shadow', 'shadow', 'css', 'elevation', 'blur', 'spread'],
    icon: svg('<rect x="3" y="3" width="13" height="13" rx="2"/><path d="M8 21h11a2 2 0 0 0 2-2V8"/>'),
    load: () => import('../tools/design/box-shadow/tool.js')
  },
  {
    id: 'border-radius',
    name: 'Border Radius Generator',
    category: 'design',
    description: 'Customize CSS border-radius corners and shapes visually.',
    keywords: ['border radius', 'corners', 'rounded', 'css', 'shape', 'pill'],
    icon: svg('<path d="M4 12V8a4 4 0 0 1 4-4h4"/><path d="M20 12V8a4 4 0 0 0-4-4h-4"/><path d="M4 12v4a4 4 0 0 0 4 4h4"/><path d="M20 12v4a4 4 0 0 1-4 4h-4"/>'),
    load: () => import('../tools/design/border-radius/tool.js')
  },
  {
    id: 'text-utilities',
    name: 'Text Utilities',
    category: 'text',
    description: 'Count words and reading time, convert case, sort lines, and find/replace.',
    keywords: ['text', 'word count', 'character count', 'case', 'slug', 'sort', 'duplicates', 'find', 'replace', 'reading time'],
    icon: svg('<polyline points="4 7 4 4 20 4 20 7"/><line x1="9" y1="20" x2="15" y2="20"/><line x1="12" y1="4" x2="12" y2="20"/>'),
    load: () => import('../tools/text/text-utilities/tool.js')
  },
  {
    id: 'diff-checker',
    name: 'Diff Checker',
    category: 'text',
    description: 'Compare two texts line by line with added and removed highlights.',
    keywords: ['diff', 'compare', 'text', 'changes', 'merge', 'lines'],
    icon: svg('<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/><path d="M5 5h4"/><path d="M15 19h4"/>'),
    load: () => import('../tools/text/diff-checker/tool.js')
  },
  {
    id: 'password-generator',
    name: 'Password Generator',
    category: 'utilities',
    description: 'Generate strong random passwords and check password strength.',
    keywords: ['password', 'generator', 'strength', 'random', 'security', 'entropy'],
    icon: svg('<rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>'),
    load: () => import('../tools/utilities/password-generator/tool.js')
  },
  {
    id: 'qr-generator',
    name: 'QR Generator',
    category: 'utilities',
    description: 'Create scannable QR codes for URLs, text, or Wi-Fi locally.',
    keywords: ['qr', 'qrcode', 'barcode', 'url', 'wifi', 'svg', 'png'],
    icon: svg('<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><path d="M14 14h3v3h-3z"/><path d="M17 17h4v4h-4z"/>'),
    load: () => import('../tools/utilities/qr-generator/tool.js')
  }
];

export function getAll() {
  return [...TOOLS];
}

export function getById(id) {
  return TOOLS.find((tool) => tool.id === id) || null;
}

export function getByCategory(category) {
  return TOOLS.filter((tool) => tool.category === category);
}

export function getCategoryLabel(categoryId) {
  const match = CATEGORIES.find((cat) => cat.id === categoryId);
  return match ? match.label : categoryId;
}

export function searchTools(query = '', category = 'all') {
  const normalizedQuery = String(query).trim().toLowerCase();
  const terms = normalizedQuery ? normalizedQuery.split(/\s+/) : [];

  return TOOLS.filter((tool) => {
    if (category && category !== 'all' && tool.category !== category) {
      return false;
    }
    if (terms.length === 0) {
      return true;
    }

    const haystack = [
      tool.name,
      tool.description,
      tool.category,
      getCategoryLabel(tool.category),
      ...(tool.keywords || [])
    ]
      .join(' ')
      .toLowerCase();

    return terms.every((term) => haystack.includes(term));
  });
}
