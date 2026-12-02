export const MAX_MENU_CARDS = 6;

export const DEFAULT_CMS = {
  version: 1,
  home: {
    menuCards: [
      {
        id: 'card-bka',
        tag: 'company rebranding – 2026',
        title: 'BKA VERTICAL',
        href: '#/design',
        image: 'https://3yqg9tnvf7.ucarecd.net/bcdaf7a1-fd06-4002-8f17-1cc76289845d/-/format/auto/',
      },
      {
        id: 'card-layla',
        tag: 'AR Effect development – 2026',
        title: 'layla – prismatic rhythm',
        href: '#/ar',
        image: 'https://3yqg9tnvf7.ucarecd.net/b1d625ff-5bd1-437c-b3ed-d86daa771e16/-/format/auto/',
      },
      {
        id: 'card-faceshop',
        tag: 'AI Character design – 2026',
        title: 'led faceshop',
        href: '#/ai',
        image: 'https://3yqg9tnvf7.ucarecd.net/a05eba44-8164-4edc-8664-8fb834fcc775/-/format/auto/',
      },
    ],
    aiGallery: [
      {
        id: 'home-ai-1',
        src: 'https://3yqg9tnvf7.ucarecd.net/560ace37-03b3-42c6-9eed-82a982e9ad39/-/format/auto/',
        alt: 'AI-продакшн — главный кадр',
      },
      {
        id: 'home-ai-2',
        src: 'https://3yqg9tnvf7.ucarecd.net/767b47df-abea-44aa-8883-78121fc57222/-/format/auto/',
        alt: 'AI-продакшн — портрет',
      },
      {
        id: 'home-ai-3',
        src: 'https://3yqg9tnvf7.ucarecd.net/7fbaf839-fa45-4c7c-bbca-1f93565d4739/-/format/auto/',
        alt: 'AI-продакшн — editorial',
      },
      {
        id: 'home-ai-4',
        src: 'https://3yqg9tnvf7.ucarecd.net/d2cf9d8a-742b-4874-b7f1-d6ddced2d105/-/format/auto/',
        alt: 'AI-продакшн — LED Faces 2',
      },
    ],
    aiAlbumUrl: '',
  },
  design: {
    latestCase: {
      banner: 'https://3yqg9tnvf7.ucarecd.net/1bdee070-1996-4007-91c7-7133d2ec12b2/-/format/auto/',
      preview: 'https://3yqg9tnvf7.ucarecd.net/98b645a2-dfc3-44f4-8c22-a2a73a7505ef/-/format/auto/',
      alt: 'Company rebranding – BKA Vertical',
    },
    behanceCases: [
      {
        id: 'beh-257802213',
        title: 'Game UI Design – Noirie',
        embedCode:
          '<iframe src="https://www.behance.net/embed/project/257802213?ilo0=1" height="316" width="404" allowfullscreen lazyload frameborder="0" allow="clipboard-write" refererPolicy="strict-origin-when-cross-origin"></iframe>',
      },
      {
        id: 'beh-255985065',
        title: 'Aurora Brew App Concept',
        embedCode:
          '<iframe src="https://www.behance.net/embed/project/255985065?ilo0=1" height="316" width="404" allowfullscreen lazyload frameborder="0" allow="clipboard-write" refererPolicy="strict-origin-when-cross-origin"></iframe>',
      },
      {
        id: 'beh-256638775',
        title: 'Company rebranding – BKA Vertical',
        embedCode:
          '<iframe src="https://www.behance.net/embed/project/256638775?ilo0=1" height="316" width="404" allowfullscreen lazyload frameborder="0" allow="clipboard-write" refererPolicy="strict-origin-when-cross-origin"></iframe>',
      },
    ],
    identityGallery: [
      { id: 'id-1', src: 'https://3yqg9tnvf7.ucarecd.net/c9aa6d83-76af-43d5-af39-696fb14a25ae/-/format/auto/', alt: 'Lopale' },
      { id: 'id-2', src: 'https://3yqg9tnvf7.ucarecd.net/3ad22a2d-84e6-4f5c-a9cb-c27fa711b114/-/format/auto/', alt: 'TeamUp' },
      { id: 'id-3', src: 'https://3yqg9tnvf7.ucarecd.net/39107093-033a-42dc-9628-a09456383e67/-/format/auto/', alt: 'Shaped' },
      { id: 'id-4', src: 'https://3yqg9tnvf7.ucarecd.net/7cc491ed-ebf8-4bf3-8bb0-116d35ab1d0f/-/format/auto/', alt: 'Aurora Brew' },
      { id: 'id-5', src: 'https://3yqg9tnvf7.ucarecd.net/dc1ae02b-805a-4a91-88e1-85f3aa1c595e/-/format/auto/', alt: 'BKA Vertical' },
      { id: 'id-6', src: 'https://3yqg9tnvf7.ucarecd.net/1d45d83d-2999-451c-9150-f8077184374a/-/format/auto/', alt: 'MyCode' },
      { id: 'id-7', src: 'https://3yqg9tnvf7.ucarecd.net/d7a1610f-1db8-42b9-8db8-b9c450946c9c/-/format/auto/', alt: 'School' },
    ],
    // Ссылка на публичный альбом Google Photos: из него сайт показывает фото
    // в карусели «Инфографика». Файлы в папке сайта не хранятся.
    infographicAlbumUrl:
      'https://photos.google.com/share/AF1QipPcxLj1Afde2_vXK4xoMBgav7SEGpAEHR5lonvr-jX8V_F1z1rg78o7DlNHvr-wKg?key=REhJaXR1N0RLcUFlV3FqV3ZwWXEyS0FSaW41Wm9B',
    // Локальные карточки удалены: галерея целиком собирается из альбома.
    infographicGallery: [],
  },
  ar: {
    videos: [
      {
        id: 'ar-1',
        title: 'Mobile Legends',
        subtitle: 'Layla – Prismatic Rhythm',
        tag: 'BODY TRACKING',
        videoSrc: 'https://3yqg9tnvf7.ucarecd.net/2dc5cff9-c8fb-463f-87d3-c51110a41f16/',
        posterSrc: 'https://3yqg9tnvf7.ucarecd.net/c5665816-aa58-413a-9330-eb613c29cd12/-/format/auto/',
      },
      {
        id: 'ar-2',
        title: 'OSCAR&FRANK',
        subtitle: 'КОЛЛЕКЦИЯ ОЧКОВ',
        tag: 'AR TRY-ON',
        videoSrc: 'https://3yqg9tnvf7.ucarecd.net/4badd364-a904-4b01-9421-edd1dbe8f74d/',
        posterSrc: 'https://3yqg9tnvf7.ucarecd.net/7a263383-4af9-4125-acbc-f3cc054834b0/-/format/auto/',
      },
      {
        id: 'ar-3',
        title: 'ACRYL – Reflection',
        subtitle: 'АРТ-РАБОТА',
        tag: 'GLASSMORPHISM',
        videoSrc: 'https://3yqg9tnvf7.ucarecd.net/f97cf3b6-1e7b-476c-be56-dcf8484559d5/',
        posterSrc: 'https://3yqg9tnvf7.ucarecd.net/5ef5aafd-cebe-49cb-bf87-97401aa1918f/-/format/auto/',
      },
      {
        id: 'ar-4',
        title: 'platinum',
        subtitle: 'ВИЗУАЛЬНЫЙ ЭФФЕКТ',
        tag: '3D MOTION',
        videoSrc: 'https://3yqg9tnvf7.ucarecd.net/311e4a83-4e43-455c-97d8-458ab8eeda57/',
        posterSrc: 'https://3yqg9tnvf7.ucarecd.net/661aa872-2510-4754-bfba-19cb3215829f/-/format/auto/',
      },
      {
        id: 'ar-5',
        title: 'Witch Glam',
        subtitle: 'HALLOWEEN SPECIAL',
        tag: 'DIGITAL MUA',
        videoSrc: 'https://3yqg9tnvf7.ucarecd.net/8eeff684-adc4-4b6e-a540-f0c0a646a662/',
        posterSrc: 'https://3yqg9tnvf7.ucarecd.net/b2b427d5-4864-4664-a588-851478b67607/-/format/auto/',
      },
      {
        id: 'ar-6',
        title: 'dreamcore!',
        subtitle: 'СТИЛЬ Y2K',
        tag: 'ВИЗУАЛЬНЫЕ РЕШЕНИЯ',
        videoSrc: 'https://3yqg9tnvf7.ucarecd.net/97000096-614c-4560-b783-ee0f99e9b9b7/',
        posterSrc: 'https://3yqg9tnvf7.ucarecd.net/1e1dc276-c494-4cec-a549-ad0a97016baa/-/format/auto/',
      },
      {
        id: 'ar-7',
        title: 'GLAMNETIC',
        subtitle: '9 ВАРИАНТОВ ПРОДУКТА',
        tag: 'BEAUTY',
        videoSrc: 'https://3yqg9tnvf7.ucarecd.net/d629e54a-3710-433a-b1f5-38ce882212bc/',
        posterSrc: 'https://3yqg9tnvf7.ucarecd.net/351b55a8-e23c-4cf8-9900-572a7a011eda/-/format/auto/',
      },
      {
        id: 'ar-8',
        title: 'Balaclava',
        subtitle: '3D + BEAUTY',
        tag: 'FASHION',
        videoSrc: 'https://3yqg9tnvf7.ucarecd.net/c2387d03-6d1b-483e-9a14-3640d9633a8f/',
        posterSrc: 'https://3yqg9tnvf7.ucarecd.net/a262110b-fcf6-4a6b-a864-3ce33bf38508/-/format/auto/',
      },
      {
        id: 'ar-9',
        title: 'Gummy Bear',
        subtitle: 'TARGET-TRACKING',
        tag: 'PHYGITAL',
        videoSrc: 'https://3yqg9tnvf7.ucarecd.net/c02d7f52-5531-44dc-8af6-8145e53931a2/',
        posterSrc: 'https://3yqg9tnvf7.ucarecd.net/802c7d5f-28db-4e57-b7e7-b37445a3ddc0/-/format/auto/',
      },
    ],
  },
  ai: {
    heroGallery: [
      { id: 'ai-h-1', src: 'https://3yqg9tnvf7.ucarecd.net/767b47df-abea-44aa-8883-78121fc57222/-/format/auto/', alt: 'Портрет' },
      { id: 'ai-h-2', src: 'https://3yqg9tnvf7.ucarecd.net/7fbaf839-fa45-4c7c-bbca-1f93565d4739/-/format/auto/', alt: 'Портрет' },
      { id: 'ai-h-3', src: 'https://3yqg9tnvf7.ucarecd.net/abc28f48-9600-4dfd-9ba3-6de9eef3f9e6/-/format/auto/', alt: 'Стальной образ' },
      { id: 'ai-h-4', src: 'https://3yqg9tnvf7.ucarecd.net/70438d13-7f95-4f64-9bde-690828b75bf3/-/format/auto/', alt: 'Спорт' },
      { id: 'ai-h-5', src: 'https://3yqg9tnvf7.ucarecd.net/c3f5969b-7edd-43f7-ad7e-de528a812467/-/format/auto/', alt: 'Гантель' },
      { id: 'ai-h-6', src: 'https://3yqg9tnvf7.ucarecd.net/f7c3b203-b8a5-4d87-badb-4ff1cc9e649d/-/format/auto/', alt: 'Мех' },
    ],
    productGallery: [
      { id: 'ai-p-1', src: 'https://3yqg9tnvf7.ucarecd.net/0492b7e3-c4d4-46c8-9d3b-e301265d548a/-/format/auto/', alt: 'Casio' },
      { id: 'ai-p-2', src: 'https://3yqg9tnvf7.ucarecd.net/a609713b-ddfc-4e51-8575-63c20a2d4867/-/format/auto/', alt: 'Coffee' },
      { id: 'ai-p-3', src: 'https://3yqg9tnvf7.ucarecd.net/d7f48d30-8883-4dc7-b5bd-c465af1358ea/-/format/auto/', alt: 'Fur' },
      { id: 'ai-p-4', src: 'https://3yqg9tnvf7.ucarecd.net/0921ad1d-270c-4d2c-a9b2-b182766f3583/-/format/auto/', alt: 'Sport' },
      { id: 'ai-p-5', src: 'https://3yqg9tnvf7.ucarecd.net/18f245b4-fd29-41c2-8ab9-0bc7ae5afb08/-/format/auto/', alt: 'Stiletto' },
      { id: 'ai-p-6', src: 'https://3yqg9tnvf7.ucarecd.net/10f50fb1-fb81-4aa5-8898-02589c41fcd0/-/format/auto/', alt: 'Wakuku' },
    ],
    heroAlbumUrl: '',
    productAlbumUrl: '',
    modelAlbumUrl: '',
    modelGallery: [
      { id: 'ai-m-1', src: 'https://3yqg9tnvf7.ucarecd.net/068e4811-bf20-4ccc-b058-75f04a0fb17f/-/format/auto/', alt: 'AI-модель 01' },
      { id: 'ai-m-2', src: 'https://3yqg9tnvf7.ucarecd.net/d8bd730f-968d-4075-999f-e1f68989b457/-/format/auto/', alt: 'AI-модель 02' },
      { id: 'ai-m-3', src: 'https://3yqg9tnvf7.ucarecd.net/7d796d62-bec3-401b-a836-2deb9a171123/-/format/auto/', alt: 'AI-модель 03' },
      { id: 'ai-m-4', src: 'https://3yqg9tnvf7.ucarecd.net/2c70c7b0-9e0e-4b4e-bc64-626fca3b00f9/-/format/auto/', alt: 'AI-модель 04' },
      { id: 'ai-m-5', src: 'https://3yqg9tnvf7.ucarecd.net/31f44d3a-bd48-4cc3-bc76-2abec8bba28f/-/format/auto/', alt: 'AI-модель 05' },
      { id: 'ai-m-6', src: 'https://3yqg9tnvf7.ucarecd.net/4946f257-9743-4aa8-b0e9-4aaecca3bae1/-/format/auto/', alt: 'AI-модель 06' },
      { id: 'ai-m-7', src: 'https://3yqg9tnvf7.ucarecd.net/0f0ec999-bf2b-470c-a286-d514ab80f6e4/-/format/auto/', alt: 'AI-модель 07' },
      { id: 'ai-m-8', src: 'https://3yqg9tnvf7.ucarecd.net/7d35ae28-b06f-4c30-b983-d57f3e9c23a2/-/format/auto/', alt: 'AI-модель 08' },
    ],
  },
};

export function cloneDefaultCms() {
  return JSON.parse(JSON.stringify(DEFAULT_CMS));
}
