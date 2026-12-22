// Starting content. Written to the database once, on the first migration.
// After that everything is edited in the admin panel

export const settings = {
  brand: {
    teamName: "PROXIOM",
    // {price} is replaced by the lowest published service price
    heroTitle: {
      ru: "Сайт для вашего бизнеса от {price}",
      kk: "Бизнесіңізге арналған сайт {price} бастап",
      en: "A website for your business from {price}",
    },
    heroLead: {
      ru: "Делаем лендинги, визитки, каталоги и промо-сайты. Точную сумму согласуем до начала работы",
      kk: "Лендинг, визитка, каталог және промо-сайт жасаймыз. Нақты бағаны жұмыс басталғанға дейін келісеміз",
      en: "We build landing pages, business card sites, catalogues and promo sites. The exact price is agreed before work starts",
    },
  },
  contacts: { phone: "", phonePublished: false, email: "", emailPublished: false },
  mail: { notifyTo: "", locale: "ru", clientConfirm: true },
  currency: { rubPerKzt: 0.177 },
  payment: {
    note: {
      ru: "Переводите оплату только после согласования суммы в этом чате",
      kk: "Төлемді сома осы чатта келісілгеннен кейін ғана аударыңыз",
      en: "Please pay only after the amount has been agreed in this chat",
    },
  },
};

export const services = [
  {
    slug: "landing", price_kzt: 15000, sort: 1,
    i18n: {
      ru: {
        title: "Лендинг", messageName: "лендинга",
        short: "Одна страница, один товар или услуга, одно действие",
        description: "Одностраничный сайт, который продаёт один конкретный товар или услугу и подталкивает посетителя к одному действию: оставить заявку, купить или записаться. Работает как цифровой рекламный буклет, где вся важная информация расположена на одной странице",
        features: ["Вся важная информация на одной странице", "Посетитель идёт к одному действию", "Удобно вести рекламу на один адрес"],
        fits: "Малый бизнес, доставка еды, курсы, ремонт, бьюти-мастера и запуск рекламы",
      },
      kk: {
        title: "Лендинг", messageName: "лендинг",
        short: "Бір бет, бір тауар немесе қызмет, бір әрекет",
        description: "Нақты бір тауарды немесе қызметті сататын және келушіні бір әрекетке бағыттайтын бір беттік сайт: өтінім қалдыру, сатып алу немесе жазылу. Барлық маңызды ақпарат бір бетте орналасқан цифрлық жарнама буклеті сияқты жұмыс істейді",
        features: ["Барлық маңызды ақпарат бір бетте", "Келуші бір әрекетке бағытталады", "Жарнаманы бір мекенжайға жүргізу ыңғайлы"],
        fits: "Шағын бизнес, тамақ жеткізу, курстар, жөндеу, бьюти-шеберлер және жарнама іске қосу",
      },
      en: {
        title: "Landing page", messageName: "a landing page",
        short: "One page, one product or service, one action",
        description: "A one-page site that sells one specific product or service and leads the visitor to one action: send a request, buy or book. It works like a digital brochure with everything important on a single page",
        features: ["Everything important on one page", "The visitor is led to one action", "One address for all your ads"],
        fits: "Small businesses, food delivery, courses, repairs, beauty professionals and ad launches",
      },
    },
  },
  {
    slug: "business-card", price_kzt: 20000, sort: 2,
    i18n: {
      ru: {
        title: "Сайт-визитка", messageName: "сайта-визитки",
        short: "От 1 до 5 страниц о компании или специалисте",
        description: "Небольшой сайт, обычно из 1-5 страниц, который рассказывает о компании или специалисте, его деятельности, услугах, ценах и контактах. Это цифровая визитка бизнеса в интернете",
        features: ["Услуги, цены и контакты в одном месте", "Отдельная страница под каждый раздел", "Одна ссылка вместо долгих объяснений"],
        fits: "Компании, частные специалисты, салоны, мастерские и студии",
      },
      kk: {
        title: "Сайт-визитка", messageName: "сайт-визитка",
        short: "Компания немесе маман туралы 1-5 бет",
        description: "Компания немесе маман, оның қызметі, бағалары мен байланыстары туралы айтатын, әдетте 1-5 беттен тұратын шағын сайт. Бұл бизнестің интернеттегі цифрлық визиткасы",
        features: ["Қызметтер, бағалар және байланыстар бір жерде", "Әр бөлімге жеке бет", "Ұзақ түсіндірудің орнына бір сілтеме"],
        fits: "Компаниялар, жеке мамандар, салондар, шеберханалар және студиялар",
      },
      en: {
        title: "Business card site", messageName: "a business card website",
        short: "1 to 5 pages about a company or a specialist",
        description: "A small site, usually 1 to 5 pages, that presents a company or a specialist: what they do, services, prices and contacts. It is your business card on the internet",
        features: ["Services, prices and contacts in one place", "A separate page for each section", "One link instead of long explanations"],
        fits: "Companies, independent specialists, salons, workshops and studios",
      },
    },
  },
  {
    slug: "catalog", price_kzt: 25000, sort: 3,
    i18n: {
      ru: {
        title: "Сайт-каталог", messageName: "сайта-каталога",
        short: "Товары с фото, ценами, фильтрами и сортировкой",
        description: "Многостраничный сайт с электронным каталогом товаров или услуг: подробные описания, фотографии, характеристики, цены, фильтры и сортировка. Посетители изучают ассортимент и отправляют заявки без обязательной онлайн-оплаты",
        features: ["Карточка с фото и ценой у каждого товара", "Фильтры и сортировка", "Заявка без онлайн-оплаты"],
        fits: "Магазины, производители, рестораны и оптовые поставщики",
      },
      kk: {
        title: "Сайт-каталог", messageName: "сайт-каталог",
        short: "Фотосы, бағасы, сүзгісі және сұрыптауы бар тауарлар",
        description: "Тауарлардың немесе қызметтердің электрондық каталогы бар көп беттік сайт: толық сипаттамалар, фотосуреттер, бағалар, сүзгілер және сұрыптау. Келушілер ассортиментті қарап, міндетті онлайн-төлемсіз өтінім жібереді",
        features: ["Әр тауарда фотосы мен бағасы бар карточка", "Сүзгілер және сұрыптау", "Онлайн-төлемсіз өтінім"],
        fits: "Дүкендер, өндірушілер, мейрамханалар және көтерме жеткізушілер",
      },
      en: {
        title: "Catalogue site", messageName: "a catalogue website",
        short: "Products with photos, prices, filters and sorting",
        description: "A multi-page site with a catalogue of products or services: full descriptions, photos, specifications, prices, filters and sorting. Visitors explore the range and send requests without mandatory online payment",
        features: ["A card with a photo and price for every product", "Filters and sorting", "Requests without online payment"],
        fits: "Shops, manufacturers, restaurants and wholesale suppliers",
      },
    },
  },
  {
    slug: "promo", price_kzt: 15000, sort: 4,
    i18n: {
      ru: {
        title: "Промо-сайт", messageName: "промо-сайта",
        short: "Яркая страница под запуск, событие или акцию",
        description: "Яркий презентационный сайт под определённое событие, запуск продукта, рекламную кампанию или акцию. Главная цель: привлечь внимание, произвести впечатление и вовлечь посетителей с помощью необычного дизайна, анимаций и интерактивных элементов",
        features: ["Необычный дизайн под одно событие", "Анимации и интерактивные элементы", "Страница живёт столько, сколько идёт кампания"],
        fits: "Запуск продукта, мероприятие, новый жилой комплекс, рекламная кампания",
      },
      kk: {
        title: "Промо-сайт", messageName: "промо-сайт",
        short: "Іске қосу, іс-шара немесе акцияға арналған жарқын бет",
        description: "Белгілі бір іс-шараға, өнімді іске қосуға, жарнама науқанына немесе акцияға арналған жарқын таныстыру сайты. Басты мақсаты: назар аудару, әсер қалдыру және ерекше дизайн, анимация, интерактивті элементтер арқылы келушілерді тарту",
        features: ["Бір оқиғаға арналған ерекше дизайн", "Анимация және интерактивті элементтер", "Бет науқан жүріп жатқанша жұмыс істейді"],
        fits: "Өнімді іске қосу, іс-шара, жаңа тұрғын үй кешені, жарнама науқаны",
      },
      en: {
        title: "Promo site", messageName: "a promo website",
        short: "A striking page for a launch, an event or a campaign",
        description: "A bold presentation site for an event, a product launch, an ad campaign or a special offer. Its goal is to catch attention, impress and involve visitors through unusual design, animation and interactive elements",
        features: ["Unusual design for a single event", "Animation and interactive elements", "The page lives as long as the campaign does"],
        fits: "Product launches, events, new residential projects, ad campaigns",
      },
    },
  },
];

export const projects = [
  {
    slug: "start-academy", service_slug: "landing", sort: 1,
    image_url: "/portfolio/start-academy-page.webp", image_w: 1265, image_h: 7466, cover_url: "/portfolio/start-academy-cover.webp", thumb_url: "/portfolio/start-academy-top.webp", tech: ["HTML", "CSS", "JavaScript", "Vercel"],
    url: "https://test-mu-three-79.vercel.app/",
    i18n: {
      ru: { title: "Академия «Старт»", description: "Страница футбольной академии ведёт родителей к одному шагу: записать ребёнка на бесплатный отбор. Короткий тест подбирает группу по возрасту" },
      kk: { title: "«Старт» академиясы", description: "Футбол академиясының беті ата-ананы бір қадамға бағыттайды: баланы тегін іріктеуге жазу. Қысқа тест жасына қарай топты таңдайды" },
      en: { title: "Start Academy", description: "A football academy page that leads parents to one step: sign a child up for a free trial. A short quiz picks the right age group" },
    },
  },
  {
    slug: "chelka", service_slug: "business-card", sort: 2,
    image_url: "/portfolio/chelka-page.webp", image_w: 1265, image_h: 6340, cover_url: "/portfolio/chelka-cover.webp", thumb_url: "/portfolio/chelka-top.webp", tech: ["Next.js", "React", "Vercel"],
    url: "https://test2-gilt-six.vercel.app/",
    i18n: {
      ru: { title: "Парикмахерская «Чёлка»", description: "Услуги, цены, мастера и контакты салона в Кызылорде. Клиент сам выбирает мастера и свободное время" },
      kk: { title: "«Чёлка» шаштаразы", description: "Қызылордадағы салонның қызметтері, бағалары, шеберлері және байланыстары. Клиент шебер мен бос уақытты өзі таңдайды" },
      en: { title: "Chelka hair salon", description: "Services, prices, stylists and contacts of a salon in Kyzylorda. Clients choose a stylist and a free slot themselves" },
    },
  },
  {
    slug: "qamyr", service_slug: "catalog", sort: 3,
    image_url: "/portfolio/qamyr-page.webp", image_w: 1265, image_h: 5677, cover_url: "/portfolio/qamyr-cover.webp", thumb_url: "/portfolio/qamyr-top.webp", tech: ["Next.js", "React", "Vercel"],
    url: "https://test-3-silk-two.vercel.app/ru",
    i18n: {
      ru: { title: "Пиццерия Qamyr", description: "Меню с фото и ценами, комбо, конструктор своей пиццы и условия доставки по районам Алматы" },
      kk: { title: "Qamyr пиццериясы", description: "Фотосы мен бағасы бар мәзір, комбо, өз пиццаңды құрастыру және Алматы аудандары бойынша жеткізу шарттары" },
      en: { title: "Qamyr pizzeria", description: "A menu with photos and prices, combos, a build-your-own pizza tool and delivery terms by Almaty district" },
    },
  },
  {
    slug: "nova-residence", service_slug: "promo", sort: 4,
    image_url: "/portfolio/nova-residence-page.webp", image_w: 1265, image_h: 5624, cover_url: "/portfolio/nova-residence-cover.webp", thumb_url: "/portfolio/nova-residence-top.webp", tech: ["Next.js", "React", "Vercel"],
    url: "https://test4-omega-ashy.vercel.app/",
    i18n: {
      ru: { title: "NOVA Residence", description: "Презентация жилого комплекса: фасады, галерея, этапы строительства и заявка на консультацию. Три языка" },
      kk: { title: "NOVA Residence", description: "Тұрғын үй кешенінің таныстырылымы: қасбеттер, галерея, құрылыс кезеңдері және кеңеске өтінім. Үш тілде" },
      en: { title: "NOVA Residence", description: "A presentation of a residential complex: facades, gallery, construction stages and a consultation request. Three languages" },
    },
  },
];

export const advantages = [
  { ru: ["Современный дизайн", "Стиль подбираем под вашу нишу и ваших клиентов"], kk: ["Заманауи дизайн", "Стильді сіздің салаңыз бен клиенттеріңізге қарай таңдаймыз"], en: ["Modern design", "The style is chosen for your field and your customers"] },
  { ru: ["Адаптивность", "Страницы работают на телефоне, планшете и компьютере"], kk: ["Бейімделгіштік", "Беттер телефонда, планшетте және компьютерде жұмыс істейді"], en: ["Responsive layout", "Pages work on phones, tablets and computers"] },
  { ru: ["Удобный интерфейс", "Цена, услуга и кнопка заявки находятся сразу"], kk: ["Ыңғайлы интерфейс", "Баға, қызмет және өтінім батырмасы бірден табылады"], en: ["Clear interface", "The price, the service and the request button are easy to find"] },
  { ru: ["Быстрая загрузка", "Сжимаем фото и загружаем только то, что видно на экране"], kk: ["Жылдам жүктелу", "Фотоларды сығып, экранда көрінетінін ғана жүктейміз"], en: ["Fast loading", "Photos are compressed and only what is on screen gets loaded"] },
  { ru: ["Индивидуальный подход", "Сначала обсуждаем задачу, потом называем точную сумму"], kk: ["Жеке көзқарас", "Алдымен міндетті талқылаймыз, содан кейін нақты соманы айтамыз"], en: ["Built around your task", "We discuss the task first and name the exact price after"] },
  { ru: ["Техническая поддержка", "Вопросы по сайту решаем в чате вашего заказа"], kk: ["Техникалық қолдау", "Сайт бойынша сұрақтарды тапсырысыңыздың чатында шешеміз"], en: ["Technical support", "Questions about the site are answered in your order chat"] },
  { ru: ["Безопасность", "Подключаем HTTPS и защищаем формы от спама"], kk: ["Қауіпсіздік", "HTTPS қосып, формаларды спамнан қорғаймыз"], en: ["Security", "HTTPS is on and forms are protected from spam"] },
].map((a, i) => ({ kind: "advantage", sort: i + 1, i18n: { ru: { title: a.ru[0], body: a.ru[1] }, kk: { title: a.kk[0], body: a.kk[1] }, en: { title: a.en[0], body: a.en[1] } } }));

export const faq = [
  { ru: ["Цена на сайте окончательная?", "Это начальная цена. Итоговая сумма зависит от числа страниц, материалов и функций. Мы называем её до начала работы"], kk: ["Сайттағы баға түпкілікті ме?", "Бұл бастапқы баға. Қорытынды сома беттер санына, материалдар мен функцияларға байланысты. Оны жұмыс басталғанға дейін айтамыз"], en: ["Is the price on the site final?", "It is a starting price. The total depends on the number of pages, materials and features. We name it before work starts"] },
  { ru: ["Как понять, какой тип сайта мне нужен?", "Ответьте на три вопроса в подборе сайта на этой странице. Если сомневаетесь, опишите задачу в заявке, и мы подскажем"], kk: ["Маған қандай сайт керегін қалай түсінемін?", "Осы беттегі сайт таңдау бөлімінде үш сұраққа жауап беріңіз. Күмәндансаңыз, міндетті өтінімде сипаттаңыз, біз кеңес береміз"], en: ["How do I know which type I need?", "Answer three questions in the site picker on this page. If you are unsure, describe the task in your request and we will advise"] },
  { ru: ["Что будет после заявки?", "Вы получите номер и личную ссылку на чат. Мы ответим там или удобным вам способом связи"], kk: ["Өтінімнен кейін не болады?", "Сіз нөмір мен чатқа жеке сілтеме аласыз. Біз сонда немесе сізге ыңғайлы байланыс тәсілімен жауап береміз"], en: ["What happens after I send a request?", "You get a number and a private chat link. We reply there or through the contact method you chose"] },
  { ru: ["Нужно ли регистрироваться?", "Для заявки нет. После неё можно подключить Email: ответы, статус и новости будут приходить на почту"], kk: ["Тіркелу керек пе?", "Өтінім үшін жоқ. Одан кейін Email қосуға болады: жауаптар, күй және жаңалықтар поштаға келеді"], en: ["Do I need to register?", "Not for a request. After it you can add your email: replies, status and news will arrive there"] },
  { ru: ["Что подготовить заранее?", "Подойдёт короткое описание бизнеса. Логотип, фото и тексты пригодятся, если они уже есть"], kk: ["Алдын ала не дайындау керек?", "Бизнестің қысқаша сипаттамасы жеткілікті. Логотип, фото және мәтіндер бар болса, пайдалы болады"], en: ["What should I prepare?", "A short description of your business is enough. A logo, photos and texts help if you already have them"] },
  { ru: ["Как проходит оплата?", "Сумму согласуем в чате, после этого там появятся реквизиты. Данные банковской карты на сайте мы не запрашиваем"], kk: ["Төлем қалай жүреді?", "Соманы чатта келісеміз, содан кейін сонда деректемелер пайда болады. Сайтта банк картасының деректерін сұрамаймыз"], en: ["How does payment work?", "We agree the amount in the chat, then the payment details appear there. We never ask for bank card data on the site"] },
].map((f, i) => ({ kind: "faq", sort: i + 1, i18n: { ru: { title: f.ru[0], body: f.ru[1] }, kk: { title: f.kk[0], body: f.kk[1] }, en: { title: f.en[0], body: f.en[1] } } }));

// Contacts shown on the site. TikTok stays hidden until it gets a link
export const socials = [
  { label: "WhatsApp +7 706 428 56 14", icon: "whatsapp", url: "https://wa.me/77064285614", sort: 1, published: true },
  { label: "Telegram +7 706 428 56 14", icon: "telegram", url: "https://t.me/+77064285614", sort: 2, published: true },
  { label: "Instagram @proga.site", icon: "instagram", url: "https://www.instagram.com/proga.site", sort: 3, published: true },
  { label: "TikTok", icon: "tiktok", url: "", sort: 4, published: false },
];

export const pageImages = {"start-academy": 7466, "chelka": 6340, "qamyr": 5677, "nova-residence": 5624};
