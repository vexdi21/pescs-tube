# PesCs Tube

Видеохостинг: лента, просмотр, лайки, комментарии, «посмотреть позже» и аккаунты — без сервера, без сборки, без рекомендаций.

Видео лежит в **VK Видео**, сайт — статика на **GitHub Pages**. Плеер вставляется ссылкой, файлы никуда не загружаются.

---

## Что уже есть

- Лента с главным видео, поиск, сортировка, «рулетка»
- Плеер VK Видео (по ссылке или по коду вставки)
- Лайки, дизлайки, «посмотреть позже», «поделиться»
- Комментарии
- Загрузка своих видео: название, описание, теги, длительность, превью
- Аккаунты: локальные (в браузере) или настоящие через Supabase
- Ночная тема, мобильная навигация, автогенерируемые афиши вместо превью
- Никаких зависимостей: четыре JS-файла и один CSS

---

## Быстрый старт

Скачай папку и открой `index.html` в браузере. Всё.

Если браузер ругается на `file://` (некоторые расширения мешают) — подними локальный сервер:

```powershell
cd pescs-tube
python -m http.server 5173
```

И зайди на `http://localhost:5173`.

При первом запуске появится демо-набор из восьми видео, чтобы было что посмотреть. Свои видео добавляются кнопкой **«Загрузить»**.

---

## Как выложить на GitHub Pages

1. Создай репозиторий на GitHub, например `pescs-tube`. Для бесплатного аккаунта он должен быть **публичным** (Pages на приватных репозиториях — только с GitHub Pro).
2. Загрузи содержимое этой папки так, чтобы `index.html` лежал в корне репозитория:

```powershell
cd pescs-tube
git init
git add .
git commit -m "PesCs Tube"
git branch -M main
git remote add origin https://github.com/ТВОЙ_НИК/pescs-tube.git
git push -u origin main
```

Если git ругается на имя и почту (`Please tell me who you are`), один раз настрой их:

```powershell
git config --global user.name "ТВОЙ_НИК"
git config --global user.email "почта@из-github"
```

3. В репозитории: **Settings → Pages → Build and deployment → Source: Deploy from a branch**, ветка `main`, папка `/ (root)`. Сохрани.
4. Через минуту сайт будет на `https://ТВОЙ_НИК.github.io/pescs-tube/`.

Ссылку можно кинуть в чат. Всё.

---

## Как добавить видео

1. Открой видео в VK → **«Поделиться» → «Экспорт»** (или «Встроить»).
2. Скопируй код целиком — там будет что-то вроде:

```html
<iframe src="https://vk.com/video_ext.php?oid=-123456&id=789012&hash=abcdef123456&hd=2" ...></iframe>
```

3. На сайте: **Загрузить видео** → вставь этот код в первое поле. Сайт сам вытащит `oid`, `id` и `hash`.

Можно вставить и обычную ссылку вида `https://vk.com/video-123456_789012` — но она сработает только для публичных видео. Для закрытых нужен `hash` из кода вставки.

**Если плеер чёрный:** проверь, что видео разрешает встраивание, и что `hash` скопирован. Если видео удалили в VK — плеер тоже скажет «нет сигнала».

---

## Настоящие аккаунты и общие лайки (Supabase, бесплатно)

Локальный режим хранит всё в браузере: у тебя лайки есть, у друга — свои, и вы их не видите. Чтобы данные были общими, нужен бэкенд. Supabase даёт его бесплатно и без карты.

### 1. Создай проект

1. Зарегистрируйся на [supabase.com](https://supabase.com) и создай новый проект (регион — ближайший).
2. Дождись, пока он поднимется.
3. Открой **Connect** (кнопка в шапке проекта) или **Settings → API Keys**. Скопируй:
   - **Project URL** — вида `https://abcdefgh.supabase.co`;
   - **Publishable key** — `sb_publishable_...` (в старых проектах это `anon public`, длинный ключ `eyJ...`).

Подойдёт любой из двух ключей: сайт отправляет его в заголовке `apikey`. Ключ `service_role` / `secret` (`sb_secret_...`) в браузер вставлять нельзя ни при каких условиях — он обходит все правила доступа.

### 2. Выполни SQL

В Supabase открой **SQL Editor → New query**, вставь целиком и нажми **Run**. Этот же скрипт лежит в файле `supabase.sql` — можно открыть его и скопировать оттуда.

```sql
-- Видео
create table if not exists public.videos (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  author text not null,
  author_id uuid references auth.users(id) on delete cascade,
  description text default '',
  tags text[] default '{}',
  duration text default '',
  thumb text default '',
  vk_oid text,
  vk_id text,
  vk_hash text,
  views integer default 0,
  created_at timestamptz default now()
);

-- Реакции: 1 = нравится, -1 = нет
create table if not exists public.reactions (
  video_id uuid references public.videos(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  value smallint not null check (value in (-1, 1)),
  created_at timestamptz default now(),
  primary key (video_id, user_id)
);

-- Комментарии
create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  video_id uuid references public.videos(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  name text not null,
  text text not null,
  created_at timestamptz default now()
);

-- Посмотреть позже
create table if not exists public.watch_later (
  video_id uuid references public.videos(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  created_at timestamptz default now(),
  primary key (video_id, user_id)
);

-- Счётчик просмотров (чтобы любой мог увеличить только его)
create or replace function public.bump_views(vid uuid)
returns void
language sql
security definer
set search_path = public
as $$
  update public.videos set views = views + 1 where id = vid;
$$;

grant execute on function public.bump_views(uuid) to anon, authenticated;

-- Доступ
alter table public.videos enable row level security;
alter table public.reactions enable row level security;
alter table public.comments enable row level security;
alter table public.watch_later enable row level security;

-- Чтобы скрипт можно было запускать повторно
drop policy if exists "videos read" on public.videos;
drop policy if exists "videos insert" on public.videos;
drop policy if exists "videos update" on public.videos;
drop policy if exists "videos delete" on public.videos;
drop policy if exists "reactions read" on public.reactions;
drop policy if exists "reactions insert" on public.reactions;
drop policy if exists "reactions update" on public.reactions;
drop policy if exists "reactions delete" on public.reactions;
drop policy if exists "comments read" on public.comments;
drop policy if exists "comments insert" on public.comments;
drop policy if exists "comments delete" on public.comments;
drop policy if exists "later read" on public.watch_later;
drop policy if exists "later insert" on public.watch_later;
drop policy if exists "later delete" on public.watch_later;

create policy "videos read" on public.videos
  for select using (true);
create policy "videos insert" on public.videos
  for insert to authenticated with check (auth.uid() = author_id);
create policy "videos update" on public.videos
  for update to authenticated using (auth.uid() = author_id) with check (auth.uid() = author_id);
create policy "videos delete" on public.videos
  for delete to authenticated using (auth.uid() = author_id);

create policy "reactions read" on public.reactions
  for select using (true);
create policy "reactions insert" on public.reactions
  for insert to authenticated with check (auth.uid() = user_id);
create policy "reactions update" on public.reactions
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "reactions delete" on public.reactions
  for delete to authenticated using (auth.uid() = user_id);

create policy "comments read" on public.comments
  for select using (true);
create policy "comments insert" on public.comments
  for insert to authenticated with check (auth.uid() = user_id);
create policy "comments delete" on public.comments
  for delete to authenticated using (auth.uid() = user_id);

create policy "later read" on public.watch_later
  for select to authenticated using (auth.uid() = user_id);
create policy "later insert" on public.watch_later
  for insert to authenticated with check (auth.uid() = user_id);
create policy "later delete" on public.watch_later
  for delete to authenticated using (auth.uid() = user_id);
```

### 3. Выключи подтверждение почты (по желанию)

**Authentication → Providers → Email** → выключи `Confirm email`. Тогда после регистрации человек сразу попадает в зал, без писем. Если оставить включённым — всё работает, но придётся подтверждать почту.

### 4. Вставь ключи в сайт

Открой `assets/js/config.js`:

```js
window.PESCS_CONFIG = {
  siteName: "PesCs Tube",
  tagline: "видеохостинг",
  supabaseUrl: "https://abcdefgh.supabase.co",
  supabaseKey: "sb_publishable_..."
};
```

Сохрани, закоммить, запушь. GitHub Pages обновится за минуту.

Открой сайт: в профиле должно появиться «облако · общие данные», а на странице входа — вкладки «Вход» и «Регистрация». Теперь лайки и комментарии видят все.

> `Publishable`/`anon`-ключ публичный по замыслу Supabase: он лежит в браузере у каждого. Доступ ограничивают политики RLS из SQL выше, а не секретность ключа. Поэтому `secret`/`service_role` не нужен и опасен.

---

## Настройка под себя

**Название.** В `assets/js/config.js` → `siteName`, и в `index.html` (заголовок вкладки, логотип, `og:title`).

**Цвета и шрифты.** `assets/css/styles.css`, блок `:root` в самом верху. Основной акцент — `--accent`, бумага — `--paper`, чернила — `--ink`. Ночная тема — `html[data-theme="night"]`.

**Демо-видео.** `assets/js/seed.js` — просто массив. Меняй заголовки и тексты или удали файл и убери `<script src="assets/js/seed.js">` из `index.html`.

**Сброс локальных данных.** Профиль → «Стереть локальные данные». Вернётся демо-набор.

---

## Как это устроено

```
index.html
supabase.sql          — схема и политики доступа для Supabase
assets/
  css/styles.css      — вся вёрстка и темы
  js/config.js        — URL и anon-ключ Supabase (или пусто)
  js/seed.js          — демо-видео
  js/store.js         — данные: localStorage или Supabase REST
  js/app.js           — роутер на хешах, экраны, события
```

- Роутинг на `#/...` — поэтому на GitHub Pages не нужны никакие настройки 404 и переписывания путей.
- `store.js` — два драйвера с одинаковым API. Если Supabase не ответил или таблицы не созданы, сайт сам падает в локальный режим и показывает предупреждение.
- Превью генерируются на лету: цвет и размер букв зависят от названия, картинка не нужна.
- Афиша «главного видео» — это тот же генератор с крупным номером.

---

## Частые проблемы

**Плеер чёрный или «нет сигнала».** Нет `hash` (закрытое видео), видео удалено, или VK запретил встраивание. Скопируй код вставки целиком из VK.

**Друзья не видят мои лайки и комментарии.** Ты в локальном режиме. Подключи Supabase (выше) — в профиле появится «облако».

**После входа пустая лента.** В облаке нет видео: загрузи первое или нажми «Загрузить демо-набор» на пустой ленте.

**Сайт открылся, но пустой белый экран.** Открой консоль браузера (F12). Обычно это опечатка в `config.js` (лишняя кавычка или старый ключ).

**Pages пишет 404.** Проверь, что `index.html` лежит в корне репозитория, а в Settings → Pages выбрана ветка `main` и папка `/ (root)`.

**Хочу свой домен.** Settings → Pages → Custom domain. Файл `CNAME` создавать не обязательно, GitHub сделает его сам.

---

## Что стоит знать

- Сайт публичный: любой, кто знает адрес, увидит ленту. Если нужно закрыть — используй приватный репозиторий с GitHub Pro или Cloudflare Access.
- Локальные аккаунты — это профиль в браузере, а не защита. Настоящая авторизация появляется только с Supabase.
- Видео не хранится на сайте: только `oid`, `id` и `hash`. Удалил в VK — пропало и здесь.
- Просмотры считаются один раз за сессию браузера.

---

Плеер — VK Видео, хостинг — GitHub Pages, рекомендаций — ноль.
