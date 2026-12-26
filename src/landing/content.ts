import type { Locale } from "@/lib/site";

export type Copy = {
  htmlLang: string;
  metaTitle: string;
  metaDescription: string;
  appDescription: string;
  nav: { language: string; theme: string; openApp: string; skip: string };
  hero: { h1: string; sub: string; cta: string; demo: string; secondary: string; note: string; sheetAlt: string };
  featuresTitle: string;
  features: { icon: string; title: string; text: string }[];
  howTitle: string;
  steps: { title: string; text: string }[];
  faqTitle: string;
  faq: { q: string; a: string }[];
  ctaBand: { title: string; button: string };
  footer: { app: string; words: string; privacy: string; languages: string; rights: string; tagline: string };
};

const ka: Copy = {
  htmlLang: "ka",
  metaTitle: "ინვოისის გენერატორი — ინვოისი ერთ წუთში | Invoice Desk",
  metaDescription:
    "უფასო ინვოისის გენერატორი საქართველოსთვის: შექმენით ინვოისი ერთ წუთში, შეინახეთ PDF-ად ან დაბეჭდეთ. თანხა სიტყვებით, რეგისტრაცია სურვილისამებრ.",
  appDescription: "უფასო ინვოისის გენერატორი: PDF, ბეჭდვა, თანხა სიტყვებით ქართულად.",
  nav: { language: "ენა", theme: "ბნელი / ნათელი რეჟიმი", openApp: "აპლიკაცია", skip: "ძირითად შინაარსზე გადასვლა" },
  hero: {
    h1: "ინვოისის გენერატორი — ინვოისი ერთ წუთში",
    sub: "შეავსეთ მყიდველი და პროდუქცია, ჯამი კი თავისით ჩაიწერება სიტყვებითაც. შეინახეთ PDF-ად ან დაბეჭდეთ A4 ფორმატში. უფასოდ, რეგისტრაცია სურვილისამებრ.",
    cta: "ინვოისის შექმნა",
    demo: "დემოს ნახვა",
    secondary: "თანხა სიტყვებით",
    note: "უფასო · რეგისტრაცია სურვილისამებრ · შესვლის გარეშე მონაცემები თქვენს მოწყობილობაზე რჩება",
    sheetAlt: "ინვოისის ნიმუში",
  },
  featuresTitle: "ყველაფერი, რაც ინვოისისთვის გჭირდებათ",
  features: [
    { icon: "printer", title: "PDF და ბეჭდვა A4 ფორმატში", text: "ინვოისი ერთ ან ორ გვერდზე: ფერადი PDF-ისთვის ან შავ-თეთრი ბეჭდვისთვის. ქართული ტექსტი სწორად ჩანს." },
    { icon: "text", title: "თანხა სიტყვებით", text: "ჯამი ავტომატურად იწერება ქართულად ლარებსა და თეთრებში. რიცხვითი სახელების წესები ავტომატური ტესტებით მოწმდება." },
    { icon: "users", title: "კლიენტები, პროდუქცია, ფასდაკლება", text: "კლიენტები და პროდუქცია ერთხელ შეგაქვთ, შემდეგ ძიებით ირჩევთ. ინვოისზე შეგიძლიათ ნებისმიერი %-იანი ფასდაკლება ან შეთანხმებული ჯამი, დღგ-ს გადამხდელებისთვის კი დღგ 18%." },
    { icon: "chart", title: "დაფა და ანალიტიკა", text: "შემოსავალი კვირების, თვეების და წლების მიხედვით, საუკეთესო და ყველაზე სუსტი პერიოდი, ტოპ კლიენტები და პროდუქცია." },
    { icon: "sheet", title: "შეინახეთ Excel-ში, გააგრძელეთ ნებისმიერ ადგილას", text: "რეგისტრაცია სავალდებულო არ არის. ერთი ღილაკით შეინახეთ მთელი სამუშაო ერთ Excel ფაილში და სხვა ბრაუზერში ან მოწყობილობაზე გახსენით, რომ იქიდან გააგრძელოთ, სადაც შეჩერდით. ან შედით Google-ით ან ელფოსტით და თქვენი სამუშაო ანგარიშში შეინახება." },
    { icon: "globe", title: "სამი ენა, ბნელი რეჟიმი", text: "ინტერფეისი ქართულად, ინგლისურად და რუსულად. ბნელი რეჟიმი და ქართული ასოების აკრეფა ლათინური კლავიატურითაც." },
  ],
  howTitle: "როგორ მუშაობს",
  steps: [
    { title: "შეიყვანეთ თქვენი მონაცემები", text: "ერთხელ შეავსეთ გამყიდველის მონაცემები, კლიენტები და პროდუქცია." },
    { title: "შეადგინეთ ინვოისი", text: "აირჩიეთ მყიდველი, დაამატეთ პროდუქცია და რაოდენობა. ჯამი და თანხა სიტყვებით თავისით დაითვლება." },
    { title: "დაბეჭდეთ ან შეინახეთ PDF", text: "ერთი ღილაკით გახსენით ბეჭდვა, შეინახეთ PDF და გაუგზავნეთ კლიენტს." },
  ],
  faqTitle: "ხშირი კითხვები",
  faq: [
    { q: "მართლა უფასოა?", a: "დიახ. გადახდა, საცდელი პერიოდი ან ფარული შეზღუდვები არ არსებობს." },
    { q: "საჭიროა ანგარიშის შექმნა?", a: "არა. გახსენით აპლიკაცია და დაიწყეთ მუშაობა. თუ გსურთ, შედით Google-ით ან ელფოსტით: თქვენი სამუშაო ანგარიშში შეინახება და სხვა მოწყობილობაზეც გააგრძელებთ." },
    { q: "სად ინახება ჩემი მონაცემები?", a: "თუ არ შესულხართ, მხოლოდ თქვენი ბრაუზერის ლოკალურ მეხსიერებაში (localStorage) და სერვერზე არაფერი იგზავნება. ბრაუზერის მონაცემების გასუფთავებამ შეიძლება ისინი წაშალოს, სხვა ბრაუზერში ან მოწყობილობაზე კი ისინი არ გამოჩნდება. ამიტომ სამუშაო შეინახეთ Excel ფაილში (აპლიკაციის გვერდზე „ჩემი მონაცემები“) და იმავე ფაილით გააგრძელეთ ნებისმიერ ბრაუზერში. თუ ანგარიშში შეხვალთ, თქვენი სამუშაო ღრუბელშიც შეინახება, თქვენს ანგარიშში (Google Firebase), და სხვა მოწყობილობებზეც გამოჩნდება." },
    { q: "შემიძლია ინვოისი PDF-ად გავგზავნო?", a: "დიახ. დააჭირეთ „PDF-ად შენახვა“ ღილაკს, ბეჭდვის ფანჯარაში აირჩიეთ PDF-ად შენახვა და მიღებული ფაილი გაუგზავნეთ კლიენტს ელფოსტით ან მესენჯერით." },
    { q: "სწორია თანხა სიტყვებით?", a: "ქართული რიცხვითი სახელების წესები (ოცობითი სისტემა) პროგრამულად არის დაწერილი და ავტომატური ტესტებით მოწმდება. ოფიციალური დოკუმენტის გაგზავნამდე მაინც გადაამოწმეთ საბოლოო ტექსტი." },
    { q: "მოწმდება საიდენტიფიკაციო კოდი და IBAN?", a: "მოწმდება ფორმატი: საიდენტიფიკაციო კოდი 9 ციფრი, პირადი ნომერი 11 ციფრი, ქართული IBAN საკონტროლო ჯამით. არასწორი მონაცემი არ ინახება. ეს ფორმატის შემოწმებაა და არა რეესტრში მოძიება." },
    { q: "მუშაობს ტელეფონზე?", a: "დიახ. ინტერფეისი ტელეფონისთვისაც არის მორგებული: ქვედა სანავიგაციო პანელი და ეკრანული კალკულატორი თანხების შესაყვანად." },
  ],
  ctaBand: { title: "მზად ხართ პირველი ინვოისისთვის?", button: "ინვოისის შექმნა" },
  footer: {
    app: "აპლიკაცია",
    words: "თანხა სიტყვებით",
    privacy: "კონფიდენციალურობა",
    languages: "ენები",
    rights: "© 2026 Invoice Desk",
    tagline: "უფასო ინვოისის გენერატორი საქართველოსთვის.",
  },
};

const en: Copy = {
  htmlLang: "en",
  metaTitle: "Free Invoice Generator for Georgia | Invoice Desk",
  metaDescription:
    "Create an invoice in a minute, print it or save it as PDF. The total is also written in Georgian words. Free, sign-up optional.",
  appDescription: "Free invoice generator: PDF, print, amount in Georgian words.",
  nav: { language: "Language", theme: "Toggle dark mode", openApp: "Open app", skip: "Skip to main content" },
  hero: {
    h1: "Free invoice generator for Georgia",
    sub: "Pick the buyer, add your items, and the total is also written out in Georgian words. Save as PDF or print on A4. Free, sign-up optional.",
    cta: "Create an invoice",
    demo: "Try the demo",
    secondary: "Amount in words",
    note: "Free · sign-up optional · without signing in, your data stays on your device",
    sheetAlt: "Sample invoice",
  },
  featuresTitle: "Everything you need to invoice",
  features: [
    { icon: "printer", title: "PDF and A4 print", text: "One or two pages, in color for PDF or black and white for printing. Georgian text renders correctly." },
    { icon: "text", title: "Amount in Georgian words", text: "The total is written out automatically in lari and tetri. The number rules are covered by automated tests." },
    { icon: "users", title: "Clients, products, discounts", text: "Save clients and products once, then pick them with search. Give any percentage discount or an agreed total, and add 18% VAT if you are a VAT payer." },
    { icon: "chart", title: "Dashboard and analytics", text: "Revenue by week, month and year, your best and weakest periods, top clients and products." },
    { icon: "sheet", title: "Save to Excel, continue anywhere", text: "No sign-up needed. Save all your work to one Excel file with one click, then open it in any browser or on another device and carry on where you left off. Or sign in with Google or your e-mail, and your work is saved to your account." },
    { icon: "globe", title: "Three languages, dark mode", text: "Interface in Georgian, English and Russian. Dark mode, and Georgian letters typed from a Latin keyboard." },
  ],
  howTitle: "How it works",
  steps: [
    { title: "Enter your details", text: "Fill in your seller details, clients and products once." },
    { title: "Build the invoice", text: "Pick the buyer, add products and quantities. The total and the amount in words are calculated for you." },
    { title: "Print or save as PDF", text: "Open the print dialog with one button, save a PDF and send it to your client." },
  ],
  faqTitle: "Frequently asked questions",
  faq: [
    { q: "Is it really free?", a: "Yes. There is no payment, trial period or hidden limit." },
    { q: "Do I need an account?", a: "No. Open the app and start working. If you like, sign in with Google or your e-mail: your work is saved to your account and you can continue on another device." },
    { q: "Where is my data stored?", a: "If you don't sign in, only in your browser's local storage, and nothing is sent to a server. Clearing your browser data can delete it, and it will not appear in another browser or on another device. That is why you can save your work to an Excel file (on the app's My details page) and continue from that file in any browser. If you sign in, your work is also saved in the cloud, in your account (Google Firebase), and appears on your other devices." },
    { q: "Can I send the invoice as a PDF?", a: "Yes. Press the Save as PDF button, choose Save as PDF in the print dialog, then send the file to your client by e-mail or messenger." },
    { q: "Are the amounts in words correct?", a: "The rules of Georgian numerals (a base-20 system) are implemented in code and checked by automated tests. Still, read the final text before you send an official document." },
    { q: "Are the tax ID and IBAN checked?", a: "The format is checked: a 9-digit tax ID, an 11-digit personal number, and a Georgian IBAN with its checksum. Invalid data is not saved. This is a format check, not a registry lookup." },
    { q: "Does it work on a phone?", a: "Yes. The interface is built for phones too, with a bottom navigation bar and an on-screen calculator for amounts." },
  ],
  ctaBand: { title: "Ready for your first invoice?", button: "Create an invoice" },
  footer: {
    app: "App",
    words: "Amount in words",
    privacy: "Privacy",
    languages: "Languages",
    rights: "© 2026 Invoice Desk",
    tagline: "A free invoice generator for Georgia.",
  },
};

const ru: Copy = {
  htmlLang: "ru",
  metaTitle: "Генератор инвойсов для Грузии — бесплатно | Invoice Desk",
  metaDescription:
    "Создайте инвойс за минуту, распечатайте или сохраните в PDF. Сумма прописью на грузинском. Бесплатно, регистрация по желанию.",
  appDescription: "Бесплатный генератор инвойсов: PDF, печать, сумма прописью на грузинском.",
  nav: { language: "Язык", theme: "Тёмная / светлая тема", openApp: "Открыть", skip: "Перейти к основному содержимому" },
  hero: {
    h1: "Генератор счетов (инвойсов) для Грузии",
    sub: "Выберите покупателя, добавьте товары, и итог сам запишется прописью на грузинском. Сохраните в PDF или распечатайте на A4. Бесплатно, регистрация по желанию.",
    cta: "Создать инвойс",
    demo: "Посмотреть демо",
    secondary: "Сумма прописью",
    note: "Бесплатно · регистрация по желанию · без входа данные остаются на вашем устройстве",
    sheetAlt: "Образец инвойса",
  },
  featuresTitle: "Всё, что нужно для инвойса",
  features: [
    { icon: "printer", title: "PDF и печать на A4", text: "Одна или две страницы: цветной вариант для PDF или чёрно-белый для печати. Грузинский текст отображается правильно." },
    { icon: "text", title: "Сумма прописью по-грузински", text: "Итог записывается словами автоматически, в лари и тетри. Правила числительных проверены автоматическими тестами." },
    { icon: "users", title: "Клиенты, товары, скидки", text: "Сохраните клиентов и товары один раз, потом выбирайте их поиском. К инвойсу можно применить любую скидку в процентах или согласованную сумму, а плательщикам НДС добавить НДС 18%." },
    { icon: "chart", title: "Панель и аналитика", text: "Доход по неделям, месяцам и годам, лучший и самый слабый периоды, лучшие клиенты и товары." },
    { icon: "sheet", title: "Сохраните в Excel, продолжайте где угодно", text: "Регистрация не обязательна. Одной кнопкой сохраните всю работу в один файл Excel, затем откройте его в любом браузере или на другом устройстве и продолжайте с того же места. Или войдите через Google или по e-mail, и работа сохранится в вашем аккаунте." },
    { icon: "globe", title: "Три языка и тёмная тема", text: "Интерфейс на грузинском, английском и русском. Тёмная тема и набор грузинских букв с обычной латинской клавиатуры." },
  ],
  howTitle: "Как это работает",
  steps: [
    { title: "Введите свои данные", text: "Один раз заполните данные продавца, клиентов и товары." },
    { title: "Составьте инвойс", text: "Выберите покупателя, добавьте товары и количество. Итог и сумма прописью посчитаются сами." },
    { title: "Распечатайте или сохраните PDF", text: "Откройте печать одной кнопкой, сохраните PDF и отправьте клиенту." },
  ],
  faqTitle: "Частые вопросы",
  faq: [
    { q: "Это действительно бесплатно?", a: "Да. Нет оплаты, пробного периода и скрытых ограничений." },
    { q: "Нужна ли регистрация?", a: "Нет. Откройте приложение и начинайте работу. При желании войдите через Google или по e-mail: работа сохранится в вашем аккаунте, и её можно будет продолжить на другом устройстве." },
    { q: "Где хранятся мои данные?", a: "Если вы не вошли в аккаунт, только в локальном хранилище вашего браузера (localStorage), и на сервер ничего не отправляется. Очистка данных браузера может их удалить, а в другом браузере или на другом устройстве их не будет. Поэтому работу можно сохранить в файл Excel (на странице «Мои данные» в приложении) и продолжить с этим файлом в любом браузере. Если войти в аккаунт, работа сохраняется и в облаке, в вашем аккаунте (Google Firebase), и появляется на других ваших устройствах." },
    { q: "Можно ли отправить инвойс в PDF?", a: "Да. Нажмите «Сохранить в PDF», в окне печати выберите «Сохранить как PDF» и отправьте файл клиенту по почте или в мессенджере." },
    { q: "Правильно ли записывается сумма прописью?", a: "Правила грузинских числительных (двадцатеричная система) реализованы в коде и проверяются автоматическими тестами. Всё же перечитайте итоговый текст перед отправкой официального документа." },
    { q: "Проверяются ли идентификационный код и IBAN?", a: "Проверяется формат: идентификационный код организации из 9 цифр, личный номер из 11 цифр, грузинский IBAN с контрольной суммой. Неверные данные не сохраняются. Это проверка формата, а не поиск в реестре." },
    { q: "Работает ли на телефоне?", a: "Да. Интерфейс подходит и для телефона: нижняя панель навигации и экранный калькулятор для ввода сумм." },
  ],
  ctaBand: { title: "Готовы к первому инвойсу?", button: "Создать инвойс" },
  footer: {
    app: "Приложение",
    words: "Сумма прописью",
    privacy: "Конфиденциальность",
    languages: "Языки",
    rights: "© 2026 Invoice Desk",
    tagline: "Бесплатный генератор инвойсов для Грузии.",
  },
};

export const COPY: Record<Locale, Copy> = { ka, en, ru };
export const LANG_NAMES: Record<Locale, string> = { ka: "ქართული", en: "English", ru: "Русский" };
