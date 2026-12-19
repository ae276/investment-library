# דוח בקרת איכות: When Genius Failed

סבב `batch-06` · **סטטוס: מאושר אחרי תיקונים** (`approved-after-fixes`) · ממוצע משוקלל 4.8

הסיכום נכתב מחדש מעותק הספר (ראו `rewrite-map.json` ו-`decisions.json`), ואחר כך עבר חמישה סוקרים, עורך ובודק (`rewrite-review/`). ספירת מילים מכנית של הגוף: 5,978. הבדיקה האחרונה: `verify-answers.json`, תוצאה `pass`.

## ציונים ושערים

| ממד | ציון אחרי תיקון | שער |
|---|---|---|
| דיוק עובדתי | 5 | pass |
| נאמנות וייחוס | 5 | pass |
| כיסוי | 5 | — |
| מבנה ובהירות | 4 | — |
| עברית | 4 | — |
| מוכנות להקלטה | 5 | pass |
| סיכון | — | pass |

## השינויים שהוחלו

| ממצאים | הכרעה | היה | נהיה | למה |
|---|---|---|---|---|
| facts-01 | accept | ככל הנראה החכם מכולם | ללא ספק החכם מכולם | In the copy (line 205, 'Probably the nerdiest, and surely the smartest, was Lawrence Hilibrand') the hedge belongs to 'nerdiest'. The book is certain about 'smartest'. |
| facts-02 | accept | עשר שנים בדיוק אחרי ההצלה קרסה ליהמן ברדרס | באותו חודש, עשר שנים אחרי ההצלה, קרסה ליהמן ברדרס | The copy (line 2091) says 'Ten years to the month after the rescue'. 'בדיוק' is a precision the book doesn't claim. |
| facts-03 | accept | מצ'ייס מנהטן השיגה הקרן קו אשראי מתחדש של חמש מאות מיליון דולר, בלי ביטחונות | דרך צ'ייס מנהטן השיגה הקרן קו אשראי מתחדש של חמש מאות מיליון דולר מקבוצה גדולה של בנקים, בלי ביטחונות | The copy (line 775): Chase's banker 'arranged for a $500 million revolving loan from a large syndicate of banks'. A small change that keeps the rest of the sentence. |
| fidelity-02 | accept | לואנשטיין דוחה את הטענה שמריוותר טרפד בכוונה את הצעת באפט. לדבריו, גם באפט לא גילה גמישות, ומריוותר ידע שהקונסורציום הוא הסיכוי היחיד. | לואנשטיין מפקפק בטענה שמריוותר טרפד בכוונה את הצעת באפט, ולדבריו היא מייחסת לו הבנה מלאה מדי של דרמה מבולבלת. מריוותר אמנם לא ניסה לפתור את הבעיות המשפטיות, אבל גם באפט לא גילה גמישות, ומריוותר ידע שאם יש לקונסורציום סיכוי, עליו לחזור מהר לבנק הפדרלי. | The copy (line 1755): the author doubts the claim ('credits J.M. with a rather full understanding of a confused ... drama') and doesn't reject it outright, and he says Meriwether knew the consortium had to return to the Fed quickly if it was to have any chance. The proposal matches the book. The paragraph stays under one hundred eighty words. |
| fidelity-03 | accept | סוחרי גולדמן מכרו את אותן פוזיציות | סוחרי גולדמן בניו יורק מכרו חלק מאותן פוזיציות | The copy (line 1463): 'Goldman's traders in New York sold some of the very same positions'. The absolute wording made the accusation harsher than the source does. |
| fidelity-04, language-23 | modify | מבודדים במשרדי הזכוכית שלהם, הם שכחו שסוחרים אינם מולקולות אקראיות, אלא אנשים שמונעים מחמדנות ומפחד, ומסוגלים להתנהגות הקיצונית של המון. הם תכנתו את השוק לצפיות קרה שמעולם לא הייתה בו. | לדבריו, הם התייחסו לסוחרים כאל חלקיקים אקראיים, ולא כאל בני אדם שמונעים מחמדנות ומפחד ומסוגלים להתנהגות קיצונית של המון. | Two consecutive sentences were a close, unmarked translation of line 1469, and 'לצפיות קרה' is hard to follow by ear. One shorter paraphrase attributed to the author fixes both. I wrote my own version, close to the fidelity proposal, keeping 'המון' as in the book ('observed in crowds') and without repeating 'שכחו' a third time. |
| structure-03 | modify | החלק השני, הנפילה, נפתח בפרק בנק התנודתיות. | החלק השני, הנפילה, נפתח בפרק השביעי, בנק התנודתיות. | The seventh chapter's number was missing, unlike all the other chapters. I added only the number. I rejected the proposed bridging sentence in paragraph thirty-one because it adds a claim that isn't in the reviewer's evidence. |
| language-01 | accept | ולכן שהפערים בין איגרות מסוכנות יותר ופחות יצטמצמו | ולכן הפערים בין איגרות מסוכנות יותר לאיגרות מסוכנות פחות יצטמצמו | 'ולכן ש' is not grammatical, and the comparison was cut off. |
| language-02 | accept | הודה סוחר בשם פול מוֹזֶר, שניהל את דסק איגרות החוב הממשלתיות, שהגיש הצעה כוזבת | הודה פול מוֹזֶר, סוחר שניהל את דסק איגרות החוב הממשלתיות, בהגשת הצעה כוזבת | Two relative clauses in a row hid the content of the confession. The wording now makes clear what he confessed to. |
| audio-04, language-03 | modify | הפרק הרביעי, יקרים המשקיעים, נפתח בתוצאות. | הפרק הרביעי נקרא משקיעים יקרים, כמו פתיחה של מכתב, והוא נפתח בתוצאות. | Audio comes first: the chapter title sounded like the narrator addressing the listeners. The audio proposal was clumsy. My version marks it as a title, explains why it is phrased as a form of address, and uses natural Hebrew word order as language-03 asked. |
| language-04 | accept | שלילדם יש שני אחוזים סיכון למות | שלילדם יש סיכון של שני אחוזים למות | 'שני אחוזים סיכון' is not standard Hebrew. |
| audio-02, language-05 | accept | האהוב עליו היה רויאל דאץ' ההולנדית ושל טרנספורט הבריטית | האהוב עליו היה הצמד רויאל דאץ' ההולנדית וחברת שֶׁל טרנספורט הבריטית | A real ambiguity under read-aloud rule 11: the name Shell sounds like the preposition 'של'. I took the audio wording, with partial niqqud on the single word (rule 10) and with the word 'הצמד', which matches the book (Royal Dutch/Shell). |
| language-06 | accept | באפילוג סופר לואנשטיין את המחיר | באפילוג מונה לואנשטיין את המחיר | Rule 11: 'סופר' before the author's name can be read as a noun ('writer'). |
| language-07, language-08 | modify | סגן יושב ראש הבנק הפדרלי האמריקאי | סגן יושב ראש הפדרל ריזרב | The glossary (approved entry Federal Reserve: 'הפדרל ריזרב') supports a separate term for the system. I changed only the places where the book is talking about the system: Mullins as vice chairman (line 379), the margin rules (line 913) and the rate cuts (line 1933). I kept 'הבנק הפדרלי' where it refers to the rescue the New York Fed organized (paragraphs three, forty-three to forty-six, fifty-two, fifty-four). For Mullins I shortened the proposal to 'סגן יושב ראש הפדרל ריזרב' instead of 'מועצת הנגידים'. |
| language-07, language-08 | modify | מגבלות האשראי של הבנק הפדרלי | מגבלות האשראי של הפדרל ריזרב | The glossary (approved entry Federal Reserve: 'הפדרל ריזרב') supports a separate term for the system. I changed only the places where the book is talking about the system: Mullins as vice chairman (line 379), the margin rules (line 913) and the rate cuts (line 1933). I kept 'הבנק הפדרלי' where it refers to the rescue the New York Fed organized (paragraphs three, forty-three to forty-six, fifty-two, fifty-four). For Mullins I shortened the proposal to 'סגן יושב ראש הפדרל ריזרב' instead of 'מועצת הנגידים'. |
| language-07, language-08 | modify | הבנק הפדרלי הוריד את הריבית מיד אחרי ההצלה | הפדרל ריזרב הוריד את הריבית מיד אחרי ההצלה | The glossary (approved entry Federal Reserve: 'הפדרל ריזרב') supports a separate term for the system. I changed only the places where the book is talking about the system: Mullins as vice chairman (line 379), the margin rules (line 913) and the rate cuts (line 1933). I kept 'הבנק הפדרלי' where it refers to the rescue the New York Fed organized (paragraphs three, forty-three to forty-six, fifty-two, fifty-four). For Mullins I shortened the proposal to 'סגן יושב ראש הפדרל ריזרב' instead of 'מועצת הנגידים'. |
| language-10 | modify | האפילוג נחתם בקאמבק. | האפילוג נחתם בחזרתו של מריוותר. | 'קאמבק' is slang that breaks the register. But 'ניסיון חזרה' is inaccurate: Meriwether did raise two hundred fifty million dollars. So I wrote 'בחזרתו של מריוותר'. |
| language-11 | accept | עליו לצדוק, בלשונו, לא רק בסוף | עליו להיות צודק, בלשונו, לא רק בסוף | The Hebrew translation of a quote marked 'בלשונו'. 'להיות צודק' is more natural to the ear and keeps the meaning ('must be right'). |
| language-12 | accept | כל בנק היה נשאר עם צד אחד של חוזה שהצד השני שלו נעלם | כל בנק היה נשאר עם חוזה שהצד שכנגד נעלם ממנו | A clear improvement: shorter and easier to follow by ear, with the same meaning. |
| language-13 | accept | את מקורה של התרבות שהשאירה בהמשך את הקרן רחוקה באופן מסוכן משאר וול סטריט | את מקורה של התרבות שהרחיקה בהמשך את הקרן, באופן מסוכן, משאר וול סטריט | A clear improvement: one verb in place of 'השאירה... רחוקה', with the same meaning. |
| language-14 | accept | אבל צריך להיות גדולים בה פי עשרה | אבל צריך לעשות אותה גדולה פי עשרה | The copy (line 239): 'you should be ten times bigger in it', meaning the size of the position. The literal translation was unclear. |
| language-16 | accept | שמול הזוהר האינטלקטואלי, הם שכחו בהדרגה | שמול הזוהר האינטלקטואלי, המשקיעים שכחו בהדרגה | Checked against the copy (line 375): it was the investors who 'gradually forgot that they were taking a leap of faith'. The pronoun was ambiguous. |
| language-17 | accept | היא חישבה שהזוג מסוכן פי עשרים וחמישה פחות מכל איגרת לבדה | היא חישבה שהסיכון בזוג קטן פי עשרים וחמישה מהסיכון בכל איגרת לבדה | A clear improvement: 'פי עשרים וחמישה פחות' is not good Hebrew. |
| language-18 | modify | אף לא פעם אחת באותה שנה הפסידה הקרן אחוז אחד בחודש | באף חודש באותה שנה לא הפסידה הקרן אחוז אחד | Checked against the copy (line 823): 'Not once in 1996 did Long-Term suffer a monthly loss of 1 percent'. The old wording could be heard as a loss every month. I dropped the proposal's 'או יותר', which isn't in the book. |
| language-21 | accept | לואנשטיין משער שאולי האמינו | לואנשטיין משער שהם האמינו | The hedge was doubled ('משער' and 'אולי'). 'משער' keeps the author's caution. |
| language-24 | accept | מסיור בפיורדים של אלסקה, בקו טלפון גרוע, הבהיר תנאי אחד | באפט, שהיה בסיור בפיורדים של אלסקה, הבהיר בקו טלפון גרוע תנאי אחד | A sentence with no subject at the end of a paragraph sounds detached when read aloud. Adding the subject makes it clear by ear. |
| audio-03 | accept | בשני בספטמבר | בתאריך השני בספטמבר | Rule 11: 'בשני בספטמבר' can be heard as 'ביום שני', and Mondays come later in the same chapter. The date is confirmed in the copy (September 2). |
| audio-05 | accept | זנב שמן | זנב שָׁמֵן | Rules 10 and 11: partial niqqud on a single word that could be read as 'שֶׁמֶן'. |
| q3 | accept | לואנשטיין | לואנסטיין | אסף אישר את הצורה הקנונית "לואנסטיין" (author_he עודכן ל"רוג'ר לואנסטיין"; במילון: Roger Lowenstein, he: לואנסטיין, status: approved, "אסף אישר (batch-06, 20.12.2026)"). הוחלפו כל המופעים של "לואנשטיין" בגוף הסיכום ובפרק המקורות, כולל עם תחיליות: 57 מופעים ב-46 פסקאות. אחרי ההחלפה לא נשאר מופע של "לואנשטיין" או של "לוונסטין" בקובץ. ה-front matter לא נגע. |

## נדחו

| ממצא | הבעיה שדווחה | למה נדחה |
|---|---|---|
| structure-01 | חזרה על רעיון 'השכחה של הגורם האנושי / סוחרים אינם מולקולות' שהוסבר במלואו בפסקה 41, ועל ההבחנה סיכון מול אי ודאות שהוסברה בפסקה 19 (עם משל מכתב בית הספר). בפסקה 51 החזרה נמשכת כמעט משפט אחר משפט ('קוביות צפויות... רוסיה אינה צפויה'). הספר עצמו חוזר על הרעיונות באפילוג, אבל בהקראה בלי מסך מול העיניים המאזין שומע אותם שלישית. פחות מפסקה שלמה, לכן minor. | The repetition is in the book itself. In the epilogue (line 2075) the author explicitly calls this 'the true lesson of Long-Term's demise'. Shortening the paragraph would weaken the author's conclusion, and the paragraph is within the limits. |
| structure-02 | נקודת הפיזור המדומה והמתאמים (אותו הימור מאות פעמים, על הנכס המסוכן יותר) מוסברת בפסקה 38 ('הקרן החזיקה את הנכס המסוכן יותר בכל ארביטראז'... עשתה אותו הימור מאות פעמים') וחוזרת כמעט בנוסח זהה בפסקה 50. בנוסף פסקה 25 מציגה את 'אף חודש לא הפסיד אחוז' כהוכחה לכוח הפיזור, כך שהחזרה בפסקה 50 גם משמשת סגירת מעגל מכוונת. לכן minor ולא major. | Paragraph thirty-eight is the analysis at the end of chapter eight, and paragraph fifty is the lesson in the epilogue. The reviewer also sees it as closing a deliberate loop. Cutting it would rewrite a passage over a stylistic repetition. |
| structure-04 | פסקה שלמה (כ-130 מילים) על מקורות הספר והראיונות שנדחתה, בעוד פרק 5 (היחסים עם הבנקים) מקבל שלוש פסקאות ופרק 6 שש. הפרופורציה תקינה ואין חסר, אבל ההערה על מקורות המחבר מקבלת נפח גדול יחסית לשוליותה למאזין. כמו כן, מספר המילים שהוצהר ב-rewrite-map.json וב-decisions.json ('כ-6,500') אינו תואם לספירה המכנית (5,948). | A style finding that doesn't clearly improve the text. The author's note on unattributed sources and the confidential memo explains where the numbers in the summary come from. The word count in the documentation (about 6,500 versus 5,948 counted mechanically) is a documentation matter, not text; the orchestrator should correct it in the summary report. |
| structure-05 | הסיכום ארוך מ-4,000 מילים (5,948). מוצעת חלוקה לפרקים (chapters) בשדה front matter. ההצעה היא רק הצעה: ערכי start בשניות תלויים בהקלטה החדשה, ולכן ניתן להגדיר אותם רק אחריה. כותרות מוצעות עם הפסקה שבה כל פרק מתחיל. | The chapters field is set only after recording, and it is front matter that the editor doesn't touch (ed-common, item 4). |
| language-09 | 'דסק' הוא עגה מקצועית. יש מקבילה עברית מקובלת, 'מחלקה'. המילה מופיעה גם בפסקה 9 ('דסק איגרות החוב הממשלתיות'). | A style preference with no rule behind it. 'דסק' is an accepted Hebrew term in finance, and 'מחלקת ארביטראז'' is longer and adds nothing. |
| language-15 | אותה מטפורה (nickels) מופיעה בפסקאות 18 ו-28 עם 'לאסוף' ו'מלקטת'. כאן 'שואבת'. עדיף פועל אחד, 'אוספת'. | The book's image is 'vacuuming up nickels' (copy, line 365), so 'שואבת' is the faithful translation. A uniform verb would cost fidelity to the source. |
| language-19 | 'שאף מחשב לא שלט בו' אינו מתחבר טבעית ל'שיקול דעת'. | The copy (line 855): 'judgment ... of the sort that no computer has ever mastered'. 'לא שלט בו' is faithful. The proposal adds 'עדיין', which changes the meaning. |
| language-20 | 'כנקשרת' כבד ולא טבעי להקראה. | A style preference with no rule. 'נקשרת' conveys the process described in the copy (line 907, 'had become knitted'), and it reads correctly. |
| language-22 | 'נגד הדרך שלהם' עמום. הכוונה שזה לא תאם את דרכם. | This renders the words of a fund trader quoted in the book ('It was so against our way', line 1191). The current version is faithful and clear, and the change isn't a clear improvement. |
| lint-01, audio-01 |  / ה-lint סימן 'קינס' במקום 'קיינס', אבל המחרוזת היא חלק מהשם הוקינס (Gregory Hawkins). אין בעיה. | A lint false positive: the string is part of the name הוקינס (Gregory Hawkins), not Keynes. The orchestrator confirmed this in the instruction, and the audio reviewer agrees. |

## הועברו לשאלות הקיימות

| ממצאים | שאלה | מידע חדש |
|---|---|---|
| fidelity-01 | q1 | A change to the blurb, which is in the front matter, so it goes to Asaf. This continues the existing q1, so no new question is opened. New information for the orchestrator to put into q1: option one says 'הבנק הפדרלי של ניו יורק כינס ארבעה עשר בנקים', which is inaccurate. The Fed convened more banks, and only fourteen committed in the end (copy, lines 1789 and 1897: 'taken over by fourteen banks'). The corrected wording for option one is: "רוג'ר לואנשטיין משחזר את עלייתה ונפילתה של לונג טרם קפיטל מנג'מנט, קרן הגידור של ג'ון מריוותר ושני זוכי נובל, שבנתה על מינוף עצום ועל מודלים של סיכון. בתוך חמישה שבועות ב-1998 נמחק רוב הונה, וארבעה עשר בנקים חילצו אותה בהסדר פרטי שתיאם הבנק הפדרלי של ניו יורק." The reviewer also confirmed that the book itself draws the conclusion against models (line 2083), which supports replacing the current blurb. |

## שאלות לאסף ותשובותיו

### q1

The current blurb promises that the review 'also presents professional criticism of turning the collapse into a verdict against financial models'. That criticism came from outside reviews (Feldman, Shefrin), and it was removed from the new summary because it is not in the book. The book's own position is actually the opposite: Lowenstein does see the collapse as a warning against relying on risk models. Should the blurb be replaced?

1. Replace with: "רוג'ר לואנשטיין משחזר את עלייתה ונפילתה של לונג טרם קפיטל מנג'מנט, קרן הגידור של ג'ון מריוותר ושני זוכי נובל, שבנתה על מינוף עצום ועל מודלים של סיכון. בתוך חמישה שבועות ב-1998 נמחק רוב הונה, והבנק הפדרלי של ניו יורק כינס ארבעה עשר בנקים להצלה פרטית."
2. Keep the current blurb
3. Different wording from you

**המלצה:** Replace it with option one. The current blurb describes content that is no longer in the summary and contradicts the author's position. The proposed blurb is two sentences and matches the body.

**עדכון מסבב הבקרה:** לפי סבב העריכה: בנוסח המוצע כתוב "הבנק הפדרלי של ניו יורק כינס ארבעה עשר בנקים", וזה לא מדויק. הבנק הפדרלי זימן יותר בנקים, ובסוף רק ארבעה עשר מהם התחייבו. הנוסח המתוקן: "וארבעה עשר בנקים חילצו אותה בהסדר פרטי שתיאם הבנק הפדרלי של ניו יורק".

**תשובה:** אסף (20.12.2026): "מקבל את הכל". ההמלצה הוחלה.

### q2

The site shows year 2000. The copy is the 2000 text plus an afterword the author added in 2010, which the summary covers. Should we add an edition note in subtitle?

1. Add subtitle: "מהדורה עם אחרית דבר משנת 2010"
2. Leave it without subtitle

**המלצה:** Add it, so a listener who hears about the 2008 crisis knows it comes from the 2010 afterword and not from the original book.

**תשובה:** אסף (20.12.2026): "מקבל את הכל". ההמלצה הוחלה.

### q3

The author's name in author_he is 'רוג'ר לואנשטיין', and the body was written to match it. The previous text used 'לוונסטין'. In English the name is pronounced with s and not sh (roughly 'לוֹאֶנְסְטַיין'). Should we fix author_he and the body, and set a canonical form in the glossary?

1. Keep 'לואנשטיין' everywhere
2. Switch everywhere to 'לואנסטיין', which is closer to the English pronunciation

**המלצה:** Keep 'לואנשטיין' for now, for consistency with the site and with the 'Lowenstein' entries in other summaries. If the recording sounds wrong, switch to 'לואנסטיין' in one batch across the site and the glossary.

**עדכון מסבב הבקרה:** אותה שאלה פתוחה גם ב-Buffett: The Making of an American Capitalist, שם הומלץ "לוונסטין". צריך להכריע פעם אחת לשני הספרים.

**תשובה:** אסף (20.12.2026): "מקבל את הכל". בהודעה המרוכזת שקיבל, ההמלצה ל-q3 בשני הספרים של המחבר הייתה הצורה "לואנסטיין", גם בגוף וגם ב-author_he, ולכן זו הצורה שהוחלה.

### q4

qa/copies.json lists the EPUB of this book as 'edition: 2001'. The copy's copyright page shows © 2000, and the file includes 'Afterword, 2010', so it is a post-2010 printing. Should we fix the entry?

1. Fix it to 'edition': '2000 text + 2010 afterword (e-book)' in a separate PR
2. Leave it

**המלצה:** Fix it in a separate PR (not this content PR), so future runs know the copy includes the afterword.

**תשובה:** אסף (20.12.2026): "מקבל את הכל". ההמלצה הוחלה.

### q5

The front matter has a 'note: קריסת LTCM' field, with Latin letters and the fund's abbreviation, and a 'src: true' field that is not in the schema described in AGENTS.md. Should they be fixed?

1. Change note to 'קריסת לונג טרם קפיטל מנג'מנט, 1998' and check src separately
2. Leave it

**המלצה:** Change note, because it shows on the site and the abbreviation means nothing to a Hebrew reader. src is a code question, so check it outside this PR.

**עדכון מסבב הבקרה:** השדה src: true הוא דגל קטלוג שהועבר מהרשימה המקורית. הוא מופיע ב-348 ספרים ואין לו השפעה, ולכן אין צורך לגעת בו.

**תשובה:** אסף (20.12.2026): "מקבל את הכל". ההמלצה הוחלה.

