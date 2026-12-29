# Global Reklam · Təkrar audit

22 dekabr 2026 · Lokal Node.js 22.23.2 · Müvəqqəti SQLite bazası · Sintetik müraciətlər

Bu siyahıda nömrələr ilkin auditə uyğundur. “Test” işlədilmiş ssenarini, “Kod” dəyişiklik və kod baxışını, “Mühit” isə canlı serverdə yoxlanmalı hissəni göstərir. Canlı məlumatlar, domen və reklam hesabları dəyişdirilməyib.

## Backend və yerləşdirmə

| № | Dəyişiklik və nəticə | Yoxlama |
|---|---|---|
| 1 | Server yalnız icazəli statik faylları verir. Baza və server kodu üçün sorğular 404 qaytardı. | Test |
| 2 | Yazılar SQLite-da aparılır. 7 paralel müraciətin 7-si də restartdan sonra qaldı. | Test |
| 3 | Açıq məlumat paketindən gizli bölmə, material və onların alt materialları çıxarıldı. | Test |
| 4 | Forma yalnız 201, `ok: true` və qeyd ID-si ilə uğur bildirir. HTML cavabında xəta göstərildi. | Test |
| 5 | JSON ilk açılışda bir dəfə idxal edilir. Tranzaksiyalar, əlaqələr, WAL və bütövlük yoxlamalı ehtiyat nüsxə aləti əlavə edildi. | Test, mühit |
| 6 | Çıxış sessiyanı serverdən silir. Köhnə cookie ilə panel sorğusu 401 qaytardı. | Test |
| 7 | Sessiya 8 saatlıq HttpOnly və SameSite=Strict cookie-dədir. Production rejimində Secure aktivdir. | Test, kod |
| 8 | Müraciət limiti 15 dəqiqədə IP üzrə 8 cəhddir. Növbəti sorğu 429 qaytardı. Proksi real IP ötürməlidir. | Test, mühit |
| 9 | Server sahələrin tipini, uzunluğunu, email, telefon, slug və əlaqələri yoxlayır. | Test |
| 10 | Fayl tipi, ilkin baytlar, uzantı və ölçü yoxlanır. Fayl adı serverdə yaradılır. Düzgün PNG qəbul edildi, uyğun olmayan fayl rədd edildi. | Test |
| 11 | Giriş ünvanı `ADMIN_EMAIL` ilə müəyyənləşir. Standartdan fərqli email ilə giriş yoxlanıldı. | Test |
| 12 | Sessiya restartdan sonra işləyir. Vaxtı bitən sessiya və sorğu sayğacları təmizlənir. | Test, kod |
| 13 | Netlify üçün yalnız proksi faylları hazırlanır. Ayrı, işlək HTTPS Node serveri və `NODE_ORIGIN` lazımdır. | Lokal build, mühit |
| 14 | Node və `_headers` üçün CSP, çərçivə, MIME, referrer və cihaz icazələri uyğunlaşdırıldı. HSTS üçün HTTPS lazımdır. | Kod, mühit |
| 15 | Nginx nümunəsində 28 MiB sorğu limiti var. Tətbiq bir fayl üçün 25 MiB qəbul edir. | Konfiqurasiya, mühit |

## CMS

| № | Dəyişiklik və nəticə | Yoxlama |
|---|---|---|
| 16 | Sayt ayarları nisbi loqo yolu ilə saxlanır. Başlıq, telefon və yeni loqo yoxlanıldı. | Test |
| 17 | Mövcud tərəfdaşın adı lokal loqo ilə dəyişdirildi. | Test |
| 18 | Bloqa şəkil yükləndi və sonradan material yenidən redaktə edildi. | Test |
| 19 | Xidmət növünü `section_type` təyin edir. Yeni xidmət CMS-də və öz ünvanında açıldı. | Test |
| 20 | Gizli kateqoriya idarəetmədə qalır. Yenidən yayımda ünvan 404-dən 200-ə keçdi. | Test |
| 21 | Silinmiş standart tərəfdaşı əlavə edən ehtiyat siyahı çıxarıldı. | Test, kod |
| 22 | Boş məhsul və tərəfdaş siyahıları boş qalır. Eyni qayda digər kolleksiyalara tətbiq edilir. | Test, kod |
| 23 | Brend, məhsul və tərəfdaş üçün CMS loqosu birinci seçilir. Header-də yeni şəkil və nömrə yoxlanıldı. | Test, kod |
| 24 | “Medianı təmizlə” qeyd ilə faylın əlaqəsini silir. Başqa qeydlərin istifadə edə biləcəyi fayl diskdən silinmir. | Test |
| 25 | Sayğaclar birbaşa bazadan oxunur. Yeniləmədən sonra 35 material və 5 məhsul göründü. İdarə edilən 35 əlavə səhifə də bölmələrə daxildir. | Test |
| 26 | Jurnal redaktəsində PDF tipi qorundu. | Test |
| 27 | “Yeni material” seçilmiş kolleksiyanı götürür. Jurnal və SEO bloqu ilə yoxlanıldı. | Test |
| 28 | Axtarış digər xidmət qruplarında uyğun sətirləri göstərir. SEO sorğusu bir uyğun material göstərdi. | Test |
| 29 | Əlaqəli materialı olan bölmənin və alt materialı olan valideynin silinməsi 409 ilə dayandırıldı. | Test |
| 30 | Sıralama bir server tranzaksiyasıdır. Eyni sıra nömrəli iki materialın yeri dəyişdirildi. | Test |
| 31 | Hər müraciət ayrıca oxunmuş sayılır. Server təsdiqindən sonra sayğac dəyişir. | Test |
| 32 | Mənbə, kampaniya, səhifə və başlanma vaxtı inbox-da görünür. | Test |
| 33 | Çıxışdan sonra login forması təmizdir. | Test |

## Görünüş və naviqasiya

| № | Dəyişiklik və nəticə | Yoxlama |
|---|---|---|
| 34 | Görünmə müşahidəsi səhifə yaradıldıqdan sonra başlayır. Paketlər və Strategiyada hər üç kart görünür. | Test |
| 35 | 1210 px və aşağıda mobil menyu açılır. 320, 390, 768, 1024, 1100, 1211, 1280 və 1440 px enlərdə header yoxlanıldı. | Test |
| 36 | Dar ekranda idarəetmə düymələri ayrıca sətirdədir. 320 px enində sil düyməsi sərhəd daxilindədir. | Test |
| 37 | 768 px və aşağıda üzən zəng paneli gizlənir. Menyuda və əlaqə bölməsində telefon qalır. | Test |
| 38 | Dar admin panelində dekorativ radar gizlənir. | Vizual baxış |
| 39 | Lokal loqolar nisbi ünvanlarla açılır. Mətn alternativi karta uyğun bölünür. | Vizual baxış |
| 40 | Xidmət başlığı və təsviri yalnız bir dəfə göstərilir. | Vizual baxış |
| 41 | Açıq menyu və dialoqda klaviatura fokusu idarə edilir. Shift+Tab ilə fokus menyuda qaldı. | Test |
| 42 | Birbaşa admin səhifəsində Escape redaktə pəncərəsini bağladı. | Test |
| 43 | Admin üslubları ayrıldı, köhnə loqo və menyu qaydalarının təkrarları azaldıldı. İctimai səhifə admin CSS və admin.js yükləmir. Bəzi köhnə CSS qaydaları saxlanılıb. | Kod, vizual baxış |
| 44 | Gizli xidməti birbaşa açanda 404 qaytarılır. | Test |
| 45 | Xidmət xüsusiyyətləri adi siyahıdır. Yalnız ayrıca yaradılmış materiallar üçün səhifə açılır. | Test |
| 46 | UTM məlumatları tab daxilində saxlanılır. CTA keçidindən sonra mənbə və kampaniya formada və inbox-da yoxlanıldı. | Test |
| 47 | Səhifələr və bloq kateqoriyaları “Media kitabxanası”ndan idarə olunur. SEO kateqoriyasına əlavə edilmiş məqalə açıq səhifədə göründü. | Test |
| 48 | SEO axtarışında Enter əsas xidmət səhifəsini açdı. | Test |
| 49 | EN sahələri, daxili səhifələr, xidmət siyahıları və CTA tərcümələri əlavə edildi. Yeni məzmunun tərcüməsini redaktor daxil edir. | Test |
| 50 | XX və XXX göstəriciləri, texniki təlimat və boş qalereya elanları çıxarıldı. Təsdiqlənməmiş statistika əlavə edilmədi. | Vizual baxış |
| 51 | Beş ayrı sorğunun yerinə bir məlumat paketi yüklənir. Aktiv səhifədə 120 saniyədən bir və yenidən fokuslananda ETag yoxlanır. Dəyişiklik yoxdursa 304 qaytarılır. | Test, kod |
| 52 | Dinamik sitemap, AZ və EN ünvanları, canonical, hreflang, Open Graph, 404, slug unikallığı və admin noindex tətbiq edildi. Nümunə bazada 164 unikal URL yoxlanıldı. Analitika üçün real ID-lər lazımdır. | Test, mühit |

## İkonlar

Link, sənəd, baxış, göndərmə, ev, çıxış, telefon, redaktə, silmə və sıralama üçün `icons.svg` istifadə edilir. Mətn oxları çıxarıldı. Sıralama və menyu üçün istiqaməti bildirən SVG işarələri saxlanıldı.

## Yoxlamanın sərhədləri

Yoxlamalar `tests/backend.test.js`, `tests/i18n.test.js` və `tests/browser.cjs` ilə aparılıb. Playwright ekranları real telefon testini əvəz etmir. Firefox lokal profil qovluğunu aça bilmədi. Nginx, Netlify, canlı HTTPS, real reklam hesabları, istehsal bazasının köçürülməsi və davamlı yüksək yük bu sınağa daxil deyildi. Buraxılış və ehtiyat nüsxə təlimatları `DEPLOYMENT.md` faylındadır.
