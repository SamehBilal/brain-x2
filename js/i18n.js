/* Words in English and Arabic. T('key') gives the current language's; T.lang is 'en' or 'ar'. */
(function () {
  'use strict';
  const W = {
    app: ['Brain', 'عقلي'],
    boards: ['Boards', 'اللوحات'],
    newBoard: ['New board', 'لوحة جديدة'],
    boardName: ['Board name', 'اسم اللوحة'],
    untitled: ['Untitled', 'بلا عنوان'],
    rename: ['Rename', 'إعادة تسمية'],
    delete: ['Delete', 'حذف'],
    deleteBoard: ['Delete this board and everything on it?', 'أتحذف هذه اللوحة وكل ما عليها؟'],
    myApps: ['My apps', 'تطبيقاتي'],
    appsHint: ['Tick an app to plug it into the brain.', 'اختر تطبيقًا لتوصيله بالعقل.'],
    today: ['Today', 'اليوم'],
    noHabits: ['No habits on this board yet.', 'لا عادات على هذه اللوحة بعد.'],
    theme: ['Theme', 'المظهر'],
    language: ['العربية', 'English'],
    export: ['Export', 'تصدير'],
    import: ['Import', 'استيراد'],
    imported: ['Board imported', 'تم الاستيراد'],
    badFile: ['That file is not a Brain export', 'هذا الملف ليس تصديرًا من «عقلي»'],
    full: ['Browser storage is full: remove some pictures', 'مساحة المتصفح ممتلئة: احذف بعض الصور'],
    note: ['Note', 'ملاحظة'],
    habit: ['Habit', 'عادة'],
    joy: ['Joy', 'ما يسعدني'],
    link: ['Link', 'رابط'],
    appNode: ['App', 'تطبيق'],
    arrange: ['Arrange around the brain', 'رتّب حول العقل'],
    fit: ['Fit everything', 'اعرض الكل'],
    zoomIn: ['Zoom in', 'تكبير'],
    zoomOut: ['Zoom out', 'تصغير'],
    reset: ['Back to the brain', 'عد إلى العقل'],
    undo: ['Undo', 'تراجع'],
    redo: ['Redo', 'إعادة'],
    help: ['Help', 'مساعدة'],
    menu: ['Side panel', 'اللوحة الجانبية'],
    color: ['Colour', 'اللون'],
    toBrain: ['Connect to the brain', 'صِل بالعقل'],
    duplicate: ['Duplicate', 'نسخة'],
    picture: ['Picture', 'صورة'],
    removePicture: ['Remove picture', 'احذف الصورة'],
    emoji: ['Emoji', 'رمز'],
    editUrl: ['Edit link', 'عدّل الرابط'],
    label: ['Label', 'عنوان'],
    flip: ['Flip direction', 'اعكس الاتجاه'],
    glasses: ['Glasses', 'نظارة'],
    brainName: ['Name your brain', 'سمِّ عقلك'],
    brainDefault: ['My brain', 'عقلي'],
    open: ['Open', 'افتح'],
    doneToday: ['Done today', 'تم اليوم'],
    markDone: ['Mark done', 'علّم كمنجز'],
    streak: ['day streak', 'يوم متتالٍ'],
    newNote: ['Double-click to write…', 'انقر مرتين للكتابة…'],
    newHabit: ['New habit', 'عادة جديدة'],
    newJoy: ['Something that makes me happy', 'شيء يسعدني'],
    newLink: ['A link', 'رابط'],
    urlPrompt: ['Paste a link', 'الصق رابطًا'],
    pickApp: ['Plug in an app', 'وصّل تطبيقًا'],
    onBoard: ['on the board', 'على اللوحة'],
    mood0: ['Sleepy — no habits done yet today', 'نعسان — لم تُنجز عادة اليوم بعد'],
    mood1: ['Getting there', 'في الطريق'],
    mood2: ['Happy — every habit done today!', 'سعيد — أنجزت كل عادات اليوم!'],
    moodNone: ['Add a habit to cheer me up', 'أضف عادة لتسعدني'],
    flow: ['Moving wires', 'أسلاك متحركة'],
    need: ['I need it', 'أحتاجه'],
    happy: ['Makes me happy', 'يسعدني'],
    caption: ['Add a caption…', 'أضف تعليقًا…'],
    changePicture: ['Change picture', 'غيّر الصورة'],
    notPicture: ['That picture could not be opened', 'تعذّر فتح هذه الصورة'],
    pictures: ['Pictures', 'صور'],
    addPictures: ['Add pictures (or drop them on the board)', 'أضف صورًا (أو أفلتها على اللوحة)'],
    group: ['Group', 'مجموعة'],
    groupHint: ['Group what is selected, or add an empty group', 'اجمع المحدد، أو أضف مجموعة فارغة'],
    groupThem: ['Put in a group', 'ضعها في مجموعة'],
    newGroup: ['Name this group', 'سمِّ هذه المجموعة'],
    ungroup: ['Ungroup (keeps the cards)', 'فك المجموعة (تبقى البطاقات)'],
    deleteGroup: ['Delete the group and everything in it', 'احذف المجموعة وكل ما فيها'],
    selectInside: ['Select what is inside', 'حدد ما بداخلها'],
    otherApp: ['Another app', 'تطبيق آخر'],
    otherAppHint: ['From any link', 'من أي رابط'],
    newApp: ['Add an app from a link', 'أضف تطبيقًا من رابط'],
    editApp: ['Edit app', 'عدّل التطبيق'],
    appName: ['Name', 'الاسم'],
    appLink: ['Link', 'الرابط'],
    appIcon: ['Icon', 'الأيقونة'],
    upload: ['Upload', 'ارفع'],
    useSiteIcon: ['Site icon', 'أيقونة الموقع'],
    save: ['Save', 'حفظ'],
    edit: ['Edit', 'تعديل'],
    removeApp: ['Remove this app from every board?', 'أتزيل هذا التطبيق من كل اللوحات؟'],
    badLink: ['That link does not look right', 'هذا الرابط لا يبدو صحيحًا'],
    themes: { night: ['Night', 'ليل'], paper: ['Paper', 'ورق'], pastel: ['Sticky notes', 'أوراق لاصقة'], sketch: ['Sketch', 'رسم يدوي'], ocean: ['Ocean', 'محيط'], forest: ['Forest', 'غابة'] },
    helpBody: [
      `<h2>How it works</h2>
      <p>The brain sits in the middle. Everything you plug into it — your apps, habits, the things that make you happy, notes and links — is a card on the board.</p>
      <ul>
        <li><b>Move around:</b> drag the empty board, scroll to pan, <kbd>Ctrl</kbd> + scroll (or pinch) to zoom.</li>
        <li><b>New note:</b> double-click the board.</li>
        <li><b>Connect:</b> drag from a dot on a card’s edge onto another card. Drop it on empty board for a new connected note.</li>
        <li><b>Edit:</b> double-click a card’s text. Click a card or wire for its colours and actions.</li>
        <li><b>Pictures:</b> drop pictures on the board, paste them, or use the Picture button. Mark each as 🛒 <i>I need it</i> or 😊 <i>Makes me happy</i>. Several at once land in a group.</li>
        <li><b>Groups:</b> <kbd>Shift</kbd> + drag to select several cards (or <kbd>Shift</kbd> + click), then <i>Put in a group</i> (<kbd>Ctrl</kbd>+<kbd>G</kbd>). A group carries its cards when you drag it; with a group selected, new cards go inside it.</li>
        <li><b>Apps:</b> plug in your own apps from the side panel, or any other app or site from a link with <i>Another app</i>.</li>
        <li><b>Keys:</b> <kbd>Del</kbd> delete · <kbd>Ctrl</kbd>+<kbd>Z</kbd> undo · <kbd>Ctrl</kbd>+<kbd>Y</kbd> redo · <kbd>Ctrl</kbd>+<kbd>D</kbd> duplicate · <kbd>F</kbd> fit · <kbd>Esc</kbd> deselect</li>
      </ul>
      <p>The brain’s mood follows today’s habits. Everything stays in this browser; use Export to keep a copy.</p>`,
      `<h2>كيف يعمل</h2>
      <p>العقل في المنتصف، وكل ما توصله به — تطبيقاتك وعاداتك وما يسعدك والملاحظات والروابط — بطاقة على اللوحة.</p>
      <ul>
        <li><b>التنقل:</b> اسحب الخلفية الفارغة، ومرّر للتحريك، و<kbd>Ctrl</kbd> مع التمرير (أو القرص) للتكبير.</li>
        <li><b>ملاحظة جديدة:</b> انقر مرتين على اللوحة.</li>
        <li><b>التوصيل:</b> اسحب من نقطة على حافة بطاقة إلى بطاقة أخرى، أو أفلته على مكان فارغ لملاحظة موصولة جديدة.</li>
        <li><b>التحرير:</b> انقر مرتين على نص البطاقة. انقر على بطاقة أو سلك لألوانه وأوامره.</li>
        <li><b>الصور:</b> أفلت صورًا على اللوحة أو الصقها أو استخدم زر «صورة». علّم كل صورة 🛒 <i>أحتاجه</i> أو 😊 <i>يسعدني</i>. عدة صور معًا توضع في مجموعة.</li>
        <li><b>المجموعات:</b> <kbd>Shift</kbd> مع السحب لتحديد عدة بطاقات (أو <kbd>Shift</kbd> مع النقر)، ثم «ضعها في مجموعة» (<kbd>Ctrl</kbd>+<kbd>G</kbd>). المجموعة تحمل بطاقاتها حين تسحبها، والبطاقات الجديدة تدخلها حين تكون محددة.</li>
        <li><b>التطبيقات:</b> وصّل تطبيقاتك من اللوحة الجانبية، أو أي تطبيق أو موقع آخر من رابط عبر «تطبيق آخر».</li>
        <li><b>المفاتيح:</b> <kbd>Del</kbd> حذف · <kbd>Ctrl</kbd>+<kbd>Z</kbd> تراجع · <kbd>Ctrl</kbd>+<kbd>Y</kbd> إعادة · <kbd>Ctrl</kbd>+<kbd>D</kbd> نسخة · <kbd>F</kbd> اعرض الكل · <kbd>Esc</kbd> إلغاء التحديد</li>
      </ul>
      <p>مزاج العقل يتبع عادات اليوم. كل شيء محفوظ في هذا المتصفح؛ استخدم «تصدير» لحفظ نسخة.</p>`
    ]
  };
  let lang = 'en';
  const T = window.T = k => {
    const v = k.split('.').reduce((o, p) => o && o[p], W);
    return Array.isArray(v) ? v[lang === 'ar' ? 1 : 0] : k;
  };
  T.pick = o => o ? (o[lang] || o.en) : '';
  Object.defineProperty(T, 'lang', {
    get: () => lang,
    set: l => { lang = l === 'ar' ? 'ar' : 'en'; document.documentElement.lang = lang; document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'; }
  });
  T.themes = Object.keys(W.themes);
})();
