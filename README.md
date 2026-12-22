# PROXIOM

Сайт команды веб-разработки: услуги и цены, портфолио, заявки, чат с клиентом и панель управления на трёх языках.
Next.js (App Router), TypeScript, PostgreSQL, Vercel Blob, Gmail API. Работает целиком на Vercel, отдельный сервер не нужен.

## Запуск на Vercel

1. **GitHub.** Создайте пустой репозиторий и отправьте в него папку проекта:
   ```bash
   git init && git add . && git commit -m "PROXIOM"
   git branch -M main
   git remote add origin https://github.com/ВАШ_ЛОГИН/proxiom.git
   git push -u origin main
   ```
2. **Проект.** На vercel.com нажмите Add New, Project и выберите репозиторий. Нажмите Deploy, настройки сборки менять не нужно. Первая сборка пройдёт без базы: сайт откроется, но формы заработают после шагов 3-6.
3. **База.** В проекте откройте Storage, создайте Neon Postgres и подключите к проекту. `DATABASE_URL` появится сам. Для Supabase скопируйте строку Transaction pooler в `DATABASE_URL`.
4. **Изображения.** Там же создайте Blob с публичным доступом и подключите к проекту. `BLOB_READ_WRITE_TOKEN` появится сам.
5. **Переменные.** Settings, Environment Variables: добавьте остальные из таблицы ниже.
6. **Сборка.** Deployments, Redeploy. Сборка сама создаст таблицы, начальные тексты, администратора и перенесёт скриншоты в Blob. Если забыть пересобрать, сайт создаст таблицы сам при первом заходе.
7. **Вход.** Откройте `/admin`, введите `ADMIN_EMAIL` и `ADMIN_PASSWORD`, затем код из письма. **Без подключённой почты войти нельзя**, потому что код приходит на Email.
8. После первого входа удалите `ADMIN_PASSWORD` из Vercel и заполните разделы «Контакты и соцсети», «Реквизиты», «Настройки».

## Environment Variables

| Переменная | Обязательна | Что это |
| --- | --- | --- |
| `DATABASE_URL` | да | Строка PostgreSQL с пулером. Подойдёт и `POSTGRES_URL` |
| `AUTH_SECRET` | нет | Случайная строка от 32 символов: `openssl rand -base64 48`. Если не задана, сайт сам создаст секрет и сохранит его в базе. При замене старые ссылки на чаты перестанут работать |
| `ADMIN_EMAIL` | да | Email администратора, сюда приходит код входа |
| `ADMIN_PASSWORD` | да | От 8 символов (лучше 12+). Хранится в базе только в виде хеша. Если поменять `ADMIN_EMAIL` или `ADMIN_PASSWORD` в Vercel и сделать Redeploy, вход в панель переключится на новые данные |
| `BLOB_READ_WRITE_TOKEN` | да | Добавляет Vercel при подключении Blob |
| `NEXT_PUBLIC_SITE_URL` | да | Адрес сайта для ссылок в письмах и SEO, например `https://proxiom.kz` |
| `GMAIL_CLIENT_ID`, `GMAIL_CLIENT_SECRET` | вариант 1 | Gmail API. Сам ящик подключается кнопкой в панели. Названия `GOOGLE_CLIENT_ID` и `GOOGLE_CLIENT_SECRET` тоже подходят |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` | вариант 2 | Почта по SMTP. Для Gmail: `smtp.gmail.com`, порт `465`, `SMTP_USER` и `MAIL_FROM` это ваш Gmail, `SMTP_PASS` это пароль приложения из https://myaccount.google.com/apppasswords (нужна двухэтапная проверка). Обычный пароль Gmail не подойдёт |
| `RESEND_API_KEY`, `RESEND_FROM` | вариант 3 | Отправка через Resend, нужен подтверждённый домен |
| `GOOGLE_SITE_VERIFICATION` | нет | Код из Google Search Console (способ «HTML-тег», только значение `content`) |
| `GOOGLE_SITE_VERIFICATION_FILE` | нет | Имя файла из Search Console для способа «HTML-файл», например `google1a2b3c4d.html` |

Достаточно одного почтового варианта. Если подключён Gmail кнопкой в панели, письма идут через него, иначе через SMTP, иначе через Resend.

### Подключение Gmail

1. В Google Cloud включите **Gmail API**.
2. Google Auth Platform, **Branding**: название PROXIOM, почта поддержки, ссылки:
   - Application home page: `https://proxiom.vercel.app/`
   - Privacy policy: `https://proxiom.vercel.app/ru/legal/privacy`
   - Terms of service: `https://proxiom.vercel.app/ru/legal/terms`
3. **Data Access**, Add or remove scopes: `openid`, `.../auth/userinfo.email`, `.../auth/gmail.send`.
4. **Clients**, Create client, тип **Web application**:
   - Authorized JavaScript origins: `https://proxiom.vercel.app`
   - Authorized redirect URIs: `https://proxiom.vercel.app/api/gmail/callback`
5. **Audience**: нажмите Publish app. В режиме Testing Google отключает доступ через 7 дней.
6. В Vercel добавьте `GMAIL_CLIENT_ID` и `GMAIL_CLIENT_SECRET`, сделайте Redeploy.
7. Откройте `/admin`, введите Email и пароль и нажмите «Подключить Gmail». Войдите в Gmail администратора и разрешите отправку писем. Код входа придёт туда же. Позже другой ящик подключается в «Настройки», «Gmail».

Google покажет «Приложение не проверено»: нажмите «Дополнительно» и «Перейти». Для вашего собственного ящика проверка Google не нужна.

### Вход через Google для клиентов

Кнопка «Продолжить с Google» появляется сама, когда в Vercel заданы `GMAIL_CLIENT_ID` и `GMAIL_CLIENT_SECRET` (или `GOOGLE_CLIENT_ID` и `GOOGLE_CLIENT_SECRET`). В Google Cloud один раз:

1. https://console.cloud.google.com/apis/credentials → ваш OAuth Client (тип Web application) → **Authorized redirect URIs** → добавьте `https://proxiom.vercel.app/api/account/google` → Save.
2. https://console.cloud.google.com/auth/audience → если статус «Testing», нажмите **Publish app**. Иначе войти смогут только адреса из списка тестировщиков. Для входа нужны только `openid`, `email`, `profile`, проверка приложения Google для них не требуется.

Клиенты могут войти через Google, по коду из письма или по Email и паролю. После регистрации по коду сайт просит придумать пароль (от 8 символов, хранится как хеш scrypt). Забытый пароль: войти по коду, затем в кабинете задать новый.

### Почему письмо с кодом может «не прийти»

Если адрес получателя совпадает с ящиком отправителя (`SMTP_USER` / `MAIL_FROM` или подключённый Gmail), Gmail кладёт такое письмо только в «Отправленные». Сайт это замечает и пишет об этом на экране ввода кода. Надёжнее завести отдельный Gmail только для отправки писем сайта (например `proxiom.site@gmail.com`), создать для него пароль приложения и указать его в `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM`. Все отправки и ошибки видны в панели, раздел «Письма».

### Google Search Console и индексация

Сайт уже готов: `sitemap.xml` собирается автоматически из всех публичных страниц на трёх языках (с hreflang), `robots.txt` закрывает панель, API, чаты заявок и личный кабинет и указывает на карту сайта. У каждой страницы свои title, description, canonical, Open Graph и Twitter Card, есть разметка Schema.org: Organization, WebSite, ProfessionalService, Service, CreativeWork, FAQPage, BreadcrumbList.

Подтверждение владения. Для адреса `proxiom.vercel.app` подходит только ресурс «Префикс URL»: DNS-записи поддомена Vercel вы менять не можете, поэтому способ «Домен» (DNS) возможен только после подключения своего домена. Варианты:

- **HTML-тег (проще всего).** Search Console, «Добавить ресурс», «Префикс URL», `https://proxiom.vercel.app/`, способ «HTML-тег». Скопируйте значение `content` и добавьте его в Vercel как `GOOGLE_SITE_VERIFICATION`, сделайте Redeploy и нажмите «Подтвердить».
- **HTML-файл.** Google даёт файл вида `google1a2b3c4d.html`. Не загружайте его, а впишите его имя в `GOOGLE_SITE_VERIFICATION_FILE` (например `google1a2b3c4d.html`), сделайте Redeploy. Сайт сам отдаст файл по адресу `https://proxiom.vercel.app/google1a2b3c4d.html`.
- **DNS.** Только для своего домена: добавьте TXT-запись от Google у регистратора домена.

После подтверждения:
1. «Файлы Sitemap»: впишите `sitemap.xml` и нажмите «Отправить».
2. «Проверка URL»: вставьте `https://proxiom.vercel.app/ru`, затем «Запросить индексирование». Повторите для `/kk`, `/en` и важных разделов.
3. Через несколько дней смотрите отчёт «Индексирование страниц». Проверка в поиске: `site:proxiom.vercel.app`.

Сроки и позиции решает Google, ускорить индексацию сверх этих шагов нельзя. Дополнительные ссылки под сайтом Google показывает сам. Когда появится свой домен, поменяйте `NEXT_PUBLIC_SITE_URL` и добавьте домен в Search Console отдельно.

### Production, Preview и Development

Сборка обновляет структуру той базы, которая указана в её окружении. Чтобы Preview не трогал рабочие заявки, включите в интеграции Neon отдельную ветку базы для Preview или задайте для Preview другой `DATABASE_URL`. Preview закрыт от поисковиков автоматически.

## Локальная разработка

```bash
npm install
cp .env.example .env.local   # заполните DATABASE_URL, AUTH_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD
npm run db:migrate
npm run dev
```

Без почты в режиме `npm run dev` код входа печатается в терминале. На Vercel этого не происходит никогда.

| Команда | Что делает |
| --- | --- |
| `npm run build` | Обновляет базу и собирает сайт |
| `npm run typecheck` | Проверяет типы |
| `npm run db:migrate` | Только обновляет базу |
| `npm run admin:reset` | Задаёт пароль из `ADMIN_PASSWORD` для `ADMIN_EMAIL` и завершает сеансы |

## Где что лежит

```
db/            схема, начальные тексты, хеширование паролей
scripts/       миграция, получение ключа Gmail
src/proxy.ts   язык, Content-Security-Policy
src/i18n/      тексты интерфейса и писем: ru, kk, en, панель
src/lib/       база, вход, заявки, письма, проверка данных
src/app/(site)   публичные страницы
src/app/(panel)  панель управления
src/app/api/     Route Handlers
```

## Как устроены важные вещи

- **Контакты** хранятся в таблице `socials` (панель, «Контакты и соцсети»). Сайт, кнопка быстрой связи и подвал писем берут их оттуда.
- **Почта клиента.** В заявке Email не спрашивается. После отправки клиент может подключить почту: вводит Email, получает код из 6 цифр, и с этого момента ответы команды, смена статуса и новости приходят в Gmail. Кабинет клиента: `/ru/account`, вход по коду на почту, без пароля.
- **Рассылка** уходит только клиентам, которые подтвердили Email и согласились на новости. В каждом письме есть ссылка «Отписаться».
- **База данных** в панели открывается только для просмотра и выгрузки в CSV. Коды входа, сеансы и хеши паролей там не показываются.
- **Чат клиента** открывается по подписанной ссылке без пароля. Ссылку можно заменить в карточке заявки. Новые сообщения приходят коротким опросом раз в 4 секунды, в тихом чате раз в 20 секунд.
- **Письма о сообщениях:** каждый ответ команды приходит клиенту на почту, команде о сообщениях клиента приходит не чаще раза в 5 минут на один чат.
- **Реквизиты** клиент видит после того, как администратор включил их в заявке. Оплата проверяется вручную, платёжный API не подключён. Номера банковских карт панель не сохраняет.
- **Ссылки на демо** вида `vercel.com/...` панель не принимает: их видит только владелец.

## Безопасность

| Риск | Защита |
| --- | --- |
| Доступ к панели (A01) | Проверка сеанса в каждом запросе `/api/admin`, чат только по подписи HMAC |
| Секреты и пароли (A02) | scrypt, в базе только хеши сеансов и кодов, секреты в переменных Vercel |
| SQL Injection и XSS (A03) | Параметризованные запросы, экранирование React и писем, CSP |
| Подбор пароля и кода (A07) | Код из 6 цифр, 5 попыток, 10 минут, лимиты по IP и Email |
| CSRF | Проверка Origin, `SameSite=Strict`, только JSON |
| SSRF (A10) | Сервер не открывает адреса, введённые людьми |
| Файлы | До 4 МБ, изображение перекодируется заново, SVG запрещён |
| Спам | Лимиты на заявки, отзывы и сообщения, скрытое поле |
| Журнал (A09) | События и письма в разделе «Журнал» |

Известный компромисс: публичные страницы отдаются из кэша, поэтому их CSP разрешает встроенные скрипты (`'unsafe-inline'`). В панели действует строгая политика с nonce.
