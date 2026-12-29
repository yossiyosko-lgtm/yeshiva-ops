# Yeshiva Ops

## פתיחה במחשב
הפעילו את Start.cmd ב־Windows עם Node.js 24 ומעלה. הקובץ פותח את http://127.0.0.1:4173 בדפדפן. השאירו את חלון השרת פתוח. אם השרת כבר רץ, פתחו ישירות את הכתובת. לאחר שינויי קוד הריצו npm run build והגישו את התיקייה dist באותה כתובת. לאחר מעבר ראשוני למנגנון העדכון, הדפדפן בודק גרסה בחזרה למערכת, בחידוש החיבור וכל 30 שניות כשהלשונית גלויה. העדכון מחכה לסיום עריכת טופס, פתק או כמות בספירה. בהיעדר חיבור נשארת הגרסה האחרונה שהותקנה בהצלחה. בדיקת שדרוג מקומית זמינה באמצעות node tests/releases.mjs.

בפתיחה ראשונה מופיע תג הדגמה. בתחתית התפריט הצדדי לחצו על **מעבר לנתוני הישיבה**. בטלפון פתחו את ״עוד״. סביבת העבודה נפתחת עם שלוש תבניות ורשומות תפעול ריקות. שתי הסביבות שומרות נתונים בנפרד. התחילו בספקים וצוות, הוסיפו מוצרים וצרו הזמנה. קליטת סחורה זמינה להזמנה שסומנה כהוזמנה.

## שמירה ובקרה
הנתונים שייכים לדפדפן, לפרופיל ולכתובת המדויקת כולל היציאה. מחיקת נתוני האתר מסירה גם את היומן. אין כניסה בסיסמה במצב מקומי. עבדו בפרופיל פרטי של מנהל הישיבה במכשיר מוגן. אין גיבוי חיצוני אוטומטי. החשבוניות נשמרות כתמונות מקומיות עד 5MB לתמונה ומופיעות גם בגרסאות היומן. עקבו אחר נפח האחסון.

ביומן בחרו פעולה ולחצו על שחזור. אם יש שינוי מאוחר תלוי, בטלו אותו קודם. ביטול קליטה מחזיר גם את המלאי, המחיר, שורות ההזמנה והדירוג. ביטול יתרת הזמנה חלקית משאיר את מה שכבר נקלט. המרה להזמנה מסירה את הפריט מרשימת הקניות. המרה לקטלוג מקשרת אותו ומשאירה אותו ברשימה.

## Developer handoff
Read AGENTS.md, SPEC.md and PROJECT_STATE.md. Use npm ci, npm run dev, npm test, node tests/sql.mjs, npx tsc --noEmit and npm run build. Run node tests/browser.mjs and node tests/explorer.mjs with Chrome installed. Screenshots go to ../../work relative to the repository. The tests use disposable databases. To regenerate database types after reviewing a schema change run node generate.mjs then npx prettier --write src/types/database.ts. Checklist JSON uses string arrays for templates and immutable labels with done flags for runs. Audit JSON stores per-table changed rows in matching before/after arrays.

### Deployment
Enable GitHub Pages with GitHub Actions as source and manually dispatch the Pages workflow. Only dist is uploaded. The site uses relative assets and a scoped service worker. Open once online over HTTPS or localhost before offline use. Development mode does not register a service worker.

For Android run npm run android then npx cap open android with an installed Android SDK. Build and sign in Android Studio. On device, open the bell and enable local reminders. These are one-shot 09:00 reminders scheduled on data refresh. Verify permission, time zone, reboot and battery behaviour on the target device.

### Optional Supabase adapter
Use a dedicated project. In a single SQL transaction apply supabase/schema.sql followed by supabase/sync.sql before committing. The first file alone has no RLS. The second restricts domain tables and the scorecard to server access and creates an authenticated, per-user snapshot table. Define VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY locally, never a privileged key. After integrating Supabase Auth, call syncSnapshot from src/services/sync.ts explicitly for a single account in the live workspace. fetchSnapshot returns remote data for inspection. The adapter refuses divergent histories and does not automatically import, merge or replicate individual relational rows. No credentials are bundled. Agent integrations should call agentApi with the correct actor inside a trusted application context.

## ניהול תיקיות וספירה תקופתית

במסך מלאי לחצו על ״תיקייה חדשה״. פתחו תיקייה כדי ליצור בתוכה עוד תיקיות או מוצרים. לחצו על שם תיקיית אב בנתיב כדי לחזור אליה. סמל העיפרון ליד הנתיב מאפשר שינוי שם או העברה. מחיקה מותרת רק בתיקייה ריקה. מוצרים שהיו קיימים לפני העדכון נשארים ברמה הראשית. אפשר לסמן כמה מוצרים, לבחור יעד ולהעביר יחד. גלישה רגילה מציגה רק מוצרים ותיקיות ברמה הנוכחית. המסנן ״מלאי נמוך בכל העומק״ מציג חריגים גם מתיקיות פנימיות.

במחשב אפשר לגרור מוצר או תיקייה ליעד או לשם בנתיב. בטלפון לחצו כחצי שנייה והזיזו כדי לגרור. שחרור ללא תנועה, לחיצה ימנית או כפתור שלוש הנקודות פותחים פעולות. אפשר להעביר רמה אחת למעלה או לחפש כל יעד דרך ״העברה לתיקייה״. לחיצה על הכמות פותחת עדכון מהיר. פעולת העברה ניתנת לביטול דרך היומן.

פתחו את התיקייה ולחצו על ״בדוק תיקייה זאת״. הספירה כוללת את כל צאצאי התיקייה בלי תלות בחיפוש ובסינון. לספירה של כל הישיבה התחילו מ״כל המלאי״. כל לחיצה על ״תואם״ או אישור כמות בסימן ✓ נשמרת במכשיר. כמות שהוקלדה ולא אושרה עדיין לא נשמרה. סינון ״טרם נספרו״ משאיר על המסך רק את העבודה שנותרה.

דרך ״ספירות״ אפשר להמשיך ספירה קיימת או לעיין בדוח היסטורי. בסיום בחרו בשמירת דוח בלבד או באישור תיקון המלאי. אם הכמות או היחידה השתנו מאז תחילת הספירה, שמרו את הדוח ופתחו ספירה חדשה. כדי לתקן ספירה סגורה יש לבטל קודם את הסיום ביומן הפעולות.

For Supabase installations apply supabase/inventory.sql after schema.sql and sync.sql. Dexie v2 upgrades existing local databases automatically. No external DB migration runs on startup.

## פתקים, ביטול מהיר וקרטונים

לחצו על סמל הפתק ליד הפעמון או בחרו ״פתקים״ בתפריט. הוסיפו טקסט או שרטוט ושמרו באמצעות הכפתור או Ctrl+Enter. ניתן לנעוץ פתק, לחפש ולפתוח לעריכה. טיוטה נשמרת בניווט בתוך האפליקציה עד לרענון. ההצעות מנתחות את השורה הראשונה באמצעות כללים מקומיים. נסו ״לקנות 6 בקבוקי שמן״, ״נזילה במטבח״ או ״מוצר חדש סוכר 24 יחידות בקרטון״. בחרו הצעה ובדקו את הטופס לפני שמירה. אישור הטופס אינו שומר את הפתק עצמו.

לכל שינוי נתונים נשמרת רשומה ביומן וניתן לבטל ישירות מההודעה במשך שש שניות. השחזור כפוף לבדיקות תלות. לאחר ביטול ניתן לבחור בהחזרה.

בטופס מוצר הזינו כמויות לקרטון מופרדות בפסיקים כגון 6, 12, 24. כפתור ״קרטונים״ מוצג ליד שדה הכמות בהזמנות, בקליטה, בעדכון מלאי, בפחת ובספירה. הזינו מספר קרטונים לכל גודל וגם יחידות בודדות ולחצו על ״הצבת הכמות״. התוצאה מחליפה את הכמות בטופס ורק אישור הפעולה שומר את השינוי. הגודל האחרון בשימוש מופיע ראשון באותו דפדפן.

Optional Supabase migration after inventory.sql is supabase/notes.sql. Local migration is automatic. Additional Chrome tests are node tests/quick.mjs and node tests/receiving.mjs.
כפתור ״קרטונים״ מופיע גם כשאין גודל מוגדר. הקלידו יחידות בקרטון ולחצו על ״שמירת גודל״ כדי לשמור אותו במוצר. בפריט חד־פעמי הגודל מיועד לחישוב הנוכחי בלבד. בשדות הכמות והמחיר אפשר להקליד שבר עשרוני עם נקודה או פסיק. גלילה וחיצי המקלדת אינם משנים את המספר.

## אריזות לפי תכולה

בעריכת מוצר הגדירו יחידת מלאי, למשל ק״ג. תחת גדלי קרטונים מלאו בכל שורה את מספר החבילות, התכולה לחבילה ויחידת התכולה. אפשר להגדיר 12 חבילות של 500 גרם לצד 12 חבילות של 250 גרם. בהיעדר תכולה נשמרת המשמעות הישנה של יחידת מלאי אחת לחבילה.

בספירה ובקליטה בוחרים גודל ומקלידים ישירות קרטונים וחבילות בודדות. בודדים הם חבילות שלמות מחוץ לקרטון. הכמות הכוללת מחושבת ביחידת המלאי. עריכת הסכום ישירות מחליפה את החישוב. הגודל האחרון שנבחר נשמר למוצר בדפדפן. לערבוב גדלים או הוספת גודל השתמשו בכפתור קרטונים. בשדה היתרה במחשבון הנוסף מזינים יחידות מלאי.

המרה אוטומטית נתמכת ביחידות משקל, נפח ואורך מוכרות. במוצר המנוהל בחבילות, חבילה נספרת כאחת והתכולה מוצגת בנפרד. בשדה מיקום התקלה מוצעים שמות אזורים בלבד. מספרי חדרים מוזנים ידנית.

## Android direct releases

The APK uses org.yeshiva.ops and a dedicated local release identity. Never replace that identity or share it with the deployment account. The signing script stores a PKCS12 and Windows user-bound password under %LOCALAPPDATA%\YeshivaOps-Signing outside the repository. Arrange an encrypted, recoverable backup of both the private key and its password with the owner before changing machines. A copy of the DPAPI XML alone is not portable.

For future releases increment versionCode and versionName in android/app/build.gradle. With JDK 21, SDK platform 36, Build Tools 35.0.0 and Gradle 8.14.3 set JAVA_HOME and ANDROID_HOME, run npm ci, npm test, npm run android and gradle -p android :app:assembleRelease. Run .\Sign-Android.ps1 under the original Windows account after a successful build. Do not initialize another key. The script verifies the signer and creates ../android/Yeshiva-Ops.apk and ../android/release.json. Never publish the signing directory or the unsigned APK.

Pages deployment uses both release assets from tag android-current. Keep a copy of each previous pair. Publish both together, then run pages.yml. Verify direct HTTPS 200 responses without redirects at android/release.json and android/Yeshiva-Ops.apk under the Pages site path. No private tokens belong in the APK. The distribution URL must be reachable without credentials.

On first install use the site link to connect the device or enter the HTTPS site root under עדכוני אפליקציה. Confirm the source. On resume the app checks after six hours since the previous successful check. Newer APKs are downloaded and verified for digest, package, version and signer before offering Android installation. Installation requires user approval. For manual recovery use the browser download in that same menu. Never uninstall to update. Android and browser have separate local data stores.

## קישורי שיתוף מקומיים

בסביבת הפיתוח או התצוגה המקומית עם Node 24 ומעלה, פתחו בתפריט את **קישורי שיתוף** ובחרו דפים. במלאי וברשימות בדיקה אפשר לבחור תיקיות ולכלול תת־תיקיות. בדקו את התצוגה המקדימה לפני ההעתקה. שינוי ההרשאה והיקף השיתוף משאיר את אותה כתובת. ביטול גישה מונע קריאות נוספות. כל מי שמחזיק בקישור יכול להשתמש בו בהתאם להרשאה. אין דרך להחזיר מידע שכבר הועתק.

הקישור המקומי נועד לבדיקה בפרופיל דפדפן נפרד באותו מחשב. פרופיל הבעלים ממשיך להחזיק בגישה למערכת המקומית ולניהול הקישורים. השרת שומר עותק מוגבל של הנתונים ותור שינויים ב־SQLite תחת ../../work/private-shares או OPS_SHARE_DIR. יש לשמור את התיקייה מחוץ לכל תיקייה שמתפרסמת. השאירו את מסך הבעלים פתוח לסנכרון עם Dexie. לפני ביטול גישה ודאו ששינויים רצויים נקלטו, כי הביטול מוחק גם שינויים ממתינים. עריכת אורח מוגבלת לשדות המסומנים בעיפרון. מבט על, יומן וסטטיסטיקה זמינים לצפייה בלבד.

GitHub Pages וה־APK אינם מריצים את שירות השיתוף. לשיתוף מרחוק נדרש שירות HTTPS עם אימות בעלים ואחסון מוגן. אין לחשוף את שרת הפיתוח או התצוגה לרשת.
