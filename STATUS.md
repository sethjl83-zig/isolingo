# Akuity — Status

Every session: read this first, update it before you finish.

## Current state
- Live on TestFlight (iOS) and EAS (Android)
- UI/UX redesign in progress, based on the designer's 22 mockups
- Design audit done: three consistency issues fixed (selection-chip styling, Cancel button color, stray blue)
- Vocab: ~1,000 words per language

## Open question
- Two batches of Cursor prompts were written. It's unconfirmed which one has already been run:
  - **Batch A:** copy fixes, duplicate "People" bug, design-consistency fixes, new screens without mockups (Build Your Own, Name Your List, Frequency modal)
  - **Batch B:** Card 1001 (Matching) and Add Existing Word
  - Check the code to see which is done before starting either.

## Sessions
| Session | Focus |
|---|---|
| Main | Building Card 1001 and Add Existing Word screens (Batch B) |
| Redesign | Design review, Cursor prompts, palette, App Store screenshots |
| Vocab | Vocab data files for all three languages (follow the vocab rules in CLAUDE.md). Currently idle. |

## Next code changes (queued)
- Rename "Top Personal Best Streaks" to "Longest Streaks"
- Update the Living Spec: the Frequency button already works, but the spec says it doesn't

## Next up (in order)
1. Confirm which prompt batch has run, then finish the other
2. Make the queued code changes above
3. Full testing pass in Expo Go
4. New TestFlight and Android builds
5. App Store submission materials: privacy policy, screenshots, listing copy

## Waiting on the designer
- App Store screenshots, in this order: Gameplay 3B German, Gameplay 2C (redo in correct-answer state), Home 5C, Stats Lifetime Stats

## After launch (backlog)
- More grammar competencies (German cases, French/Spanish equivalents)
- Passive review mode
- User-added photos and mnemonics
- Persistent decks
- Possibly revisit the color palette

## Decisions log
- Keeping the designer's original palette for now (about 16 alternates explored; the green and orange values from that exploration are not in use)
- Vocab Bank Manager: version 2 (slider layout)

## Session log
- 2027-01-01: The first-launch celebration now keeps a blank background until "Welcome, [Name]!" lands on the dashboard heading, then the heading takes over and the rest of the dashboard fades in one element at a time. A normal launch still shows the dashboard immediately. Next: phone check of that first-launch sequence on iOS and Android, including a long name and Reduce Motion.
- 2026-12-29: The welcome greeting now lands on the dashboard heading text. Android study buttons stay above the Production keyboard, and Android no longer draws gray frames on translucent elevated controls. The Add Word freeze on Android was investigated and not changed.
- 2026-12-25: The Dashboard accuracy ring fill now follows the percentage, starting at the top and growing clockwise, and a language with no answers shows an empty ring with a dash.
- 2026-12-25: EAS Update is configured so a later JavaScript-only fix can reach a build made after this change, with runtime version following app version 1.0.0 and the production profile on channel production.
- 2026-12-24: The pale line above Remove, Replace, Frequency, and Pause is gone because that row's top border is now transparent and still takes 1 point of space.
- 2026-12-21: On iOS, typed text and the cursor in the 48-point Jakarta Medium fields sit on the vertical center. That covers Add Missing Word, the Build Your Own list name, the Vocab Bank rename field, and the Welcome name. Android keeps the old line height. Next: phone check of those four fields with a placeholder, then text with g, y, p, and Ä Ö Ü ß.
- 2026-12-20: Add Missing Word now follows the checkbox of the custom list it was opened from. Unchecking that list leaves the word off it. A curated list opened from still always receives the word. Next: phone check of Add Missing Word from a custom list, once with that row checked and once unchecked.
- 2026-12-20: Start Over still keeps words added with Add Missing Word. If any are stored, the confirmation popup offers an unchecked box, "Also delete the words I added". Checking it deletes those words after the usual wipe. Next: phone check of Start Over with the box left off, then again with the box checked.
- 2026-12-20: Add Missing Word now keeps each new word in a hidden store and treats it like a vocab-bank word. The word joins the list the screen was opened from, any existing curated lists for the chosen topics, and any checked custom lists. A topic list added later includes matching saved words. Add Existing Word and Build Your Own show those words. Start Over leaves the store in place. Next: phone check of Add Missing Word from a curated list and from a custom list, then add that topic again after deleting it.
- 2026-12-19: On iOS the session push uses a rightward slide that does not put the Production keyboard through the darker transition color. The field asks for the light keyboard, and the native root fill is #F7F5FD. Next: phone check of a Production start on iPhone 16, watching the keyboard color for the whole slide.
- 2026-12-19: Start waits to paint the list row until the focus load has chosen a list, so a remount does not flash the books icon. The deck size pill uses the newly selected list's saved size in that same update. Next: phone check of Animals after Exit Study, and Time after a list whose size is 25.
- 2026-12-19: Start is compact enough for one iPhone 16 screen at default text size. Sports is saddle brown on the gray well. Popups with no keyboard show without the 500 ms wait. Production starts in the keyboard layout, and the session background stays #F7F5FD under the sliding keyboard. Next: phone check of Start, Delete List, a Production start, and the Sports icon.
- 2026-12-18: Rule B now forces Production only when its share is strictly larger than the other type and Production is missing from the last 3 cards. Equal shares no longer treat Production as the largest. Rule A is unchanged. Next: phone check of a mixed session against the two Card Frequency mixes.
- 2026-12-18: Card dealing now follows the Card Frequency mix. The larger share has no same-type cap. The smaller share cannot appear 3 times in a row. Equal shares keep the cap of 5. Production is still forced when it is the largest share and missing from the last 3 cards. Next: phone check of a mixed session against the two Card Frequency mixes.
- 2026-12-18: Stats View More virtualizes the word list. Production uses the last keyboard height from the first open frame. Popup lines balance without changing the words. Start uses direction radio cards and a continue card. Deck size is per list, with an unchosen list inheriting the size on screen. Music is Entypo note and Sports is Ionicons american-football. Card Frequency is two mixes with linked buttons. Next: phone check of View More, the keyboard open, Start, Settings, and the two icons.
- 2026-12-17: General Vocab, Gender, and My Vocabulary no longer crash on open. The topic icon imports the name it uses. Select Language and the dashboard confirms appear without a keyboard report, and a hidden sheet does not take touches. A JavaScript error is stored and shown on the next dashboard launch. Dismiss clears only that note.
- 2026-12-17: Exit Study, Android back, and the iOS swipe from a session return to Start. Home still returns to the dashboard. A list created from a study mode leaves the dashboard under Start. Choose What to Study is only the list picker. The Start screen flow is complete.
- 2026-12-17: Direction and Deck Size are gone. Dashboard, a new list from a study mode, and Choose What to Study all open Start. Start can open on a chosen list. A new list does not pick a deck size. Exit Study is unchanged. Next: step 6, back and Exit Study.
- 2026-12-17: Set as Default is one list per language, shared by General Vocab and Gender. Older per-competency defaults are migrated once. Start pre-selects that list. My Lists no longer asks which study mode.
- 2026-12-17: Start shows Continue (N words) when this list and competency have a saved deck with words left. Continue reopens that deck. Start New still draws a fresh one. An emptied deck shows Start only.
- 2026-12-17: The dashboard opens the Start screen. Start uses the real list, a deck size per competency, and a direction per competency and language. Start draws a fresh deck and opens the session. Continue is not built yet. Choose What to Study, Direction, and Deck Size still work.
- 2026-12-16: The Start screen layout is in place and is not opened from the dashboard. List, direction, deck size, and Start or Continue are static. General Vocabulary and Gender still launch study as before.
- 2026-12-16: Build Your Own and Add Existing Word chips use friendly names, including Linking Words and four separate basic chips, and still filter on the raw tag. Add Missing Word offers the 23 topics plus General, with the shared topic icons tinted to match the old chips.
- 2026-12-16: Study a Topic shows all 24 topics, sorted A–Z by the name on the row. Linking Words is the connectors list, and an older list named Connectors keeps that name and that topic. Music, Sports, Civics, Finance, School, and Science have icons. Category chips are unchanged.
- 2026-12-15: Sheets stay invisible until their size, the safe area, and the keyboard height they need are known, then fade in over 150 ms and do not move. A shorter window only shifts a sheet enough to keep it on screen. The confirmation banner keeps the inset it first knew.
- 2026-12-15: The up chevron on Build Your Own, Add Missing Word, and Vocab Bank no longer waits for the stack appear event. A sheet that leaves the keyboard open keeps the position it opened at. The Spanish "Why 'el agua'?" body is left aligned, with slightly less side padding, and short endings stay together.
- 2026-12-14: Study a Topic hides topics this language already has, matched by topic key. Adding one shows "Topic added." and waits 800 ms before leaving. Production cards keep the extra 6 points under Flip and Submit only when that space does not force tightening. A card that would tighten uses the old 2-point padding.
- 2026-12-14: On iOS the keyboard chevron swaps when the keyboard starts to move, and the tab still rides the close. Android still swaps when the keyboard has opened or closed. The up chevron on Build Your Own, Add Missing Word, and Vocab Bank shows on the next frame after the slide, with no 700 ms wait. Flip and Submit sit 6 points higher above the word row, and that space is in the Production fit.
- 2026-12-14: Spanish definite cards for agua, águila, ala, aula, and hambre show "Special case: see more." on the first try when the answer is la plus that noun. The spelling hint stays off for that try. The popup names the card's noun. Got it stays on screen if the text scrolls.
- 2026-12-14: English-to-German Production cards no longer hit a missing TILE_GAP when the gender tiles render. The row reads the same 20-point gap the fit uses, and lowers it only when the fit does.
- 2026-12-13: A user-built list can be renamed from its edit screen. The pencil sits to the right of the name. A curated list has no pencil. Saving changes only the name. Decks, stats, and the default list stay on the list id.
- 2026-12-13: Build Your Own, Add Missing Word, and Vocab Bank show an up chevron on the keyboard tab while the keyboard is down. Tapping it focuses the last field, or the first field if none has been focused. The down chevron is unchanged when the keyboard is up. Add Existing Word and the study cards do not show it.
- 2026-12-13: Target-to-English sense labels show only when another entry has the same lemma. A unique lemma no longer shows a label just because the English gloss overlaps. English-to-target labels are unchanged.
- 2026-12-13: Spanish feminine nouns that take el show "Special case: see more." in the hint strip once the answer is revealed. The link opens a sheet that stays above the keyboard. la agua does not show (wrong gender).
- 2026-12-13: Topic icons show on Choose What to Study and the Add Missing Word checklist, using the same drawing as My Lists. The Choose What to Study back chevron and Android back slide to the dashboard.
- 2026-12-13: Home pops back to the dashboard already on the stack, with the same back transition as Exit Study. The dashboard is the only screen left. The back chevron and the iOS swipe are unchanged.
- 2026-12-13: Typing the counterpart's own English on a target-to-English card, such as "the female friend" for "el amigo", stays wrong and shows "(wrong gender)" instead of the spelling hint. A real typo still gets the spelling hint.
- 2026-12-13: With the keyboard open, the word-management row sits 6 points above the keyboard. That space comes from the gap under Flip/Submit, so the scroll area does not shrink. The closed keyboard is unchanged.
- 2026-12-13: Every Production card reserves the sense-label line, empty when there is no label. On a short keyboard the tile gap, tile height, and prompt shrink only as far as the measured space needs. An iPhone 16 keeps the full sizes. Some small phones still scroll.
- 2026-12-12: Sheets that close the keyboard, including Deck Options and Your Deck Is Small, open at the full-screen center on the first frame. Sheets that leave the keyboard open still center above it.
- 2026-12-12: Direction resets its deck when the route list changes, and a saved-deck read waits for pending writes. A second tap cannot open another list. Add Words stays disabled when nothing can be added. Trash shows "Word removed." Creating a list from My Lists does not ask for a deck size.
- 2026-12-12: Launch-blocking deck investigation only. No app code changed. The deck builder does not mix lists. A reused Direction screen and a storage read that beats the write queue can keep the previous deck. Add Words can no-op after words were removed this session. Save Changes tracks frequency only. Adding a list from My Vocabulary opens Deck Size even when study does not start.
- 2026-12-11: The Body topic icon is the filled Ionicons "body" glyph, in #FF6F91 on #FFEEF2. The arms and legs are spread. The painted figure is about 36 points tall and fits the 44- and 56-point wells. The Ionicons font loads before the first screen.
- 2026-12-11: The Body topic icon is the Material Icons "man" glyph, in #FF6F91 on #FFEEF2, about 36 points tall. The View drawing is gone. The icon font loads before the first screen.
- 2026-12-11: The Body topic icon is a standing figure in #FF6F91 on #FFEEF2. The arms hang straight down and the leg gap runs up to the crotch. Both gaps are 2 points.
- 2026-12-11: Add Missing Word matches the Target/English chip height and has 14 points of side padding. The label stays full size. Tight rows tighten the chips first. A 320-point-wide phone fits at normal text size. At 1.15 and 1.3 that width is too narrow for the full labels.
- 2026-12-11: The selected direction-slider label is centered on the same baseline as the unselected labels. It is no longer stretched to the pill height.
- 2026-12-11: homard is aspirated h. The card accepts "le homard" and "mon homard", and rejects "l'homard" with no gender hint. No other h-initial noun changed.
- 2026-12-11: Aspirated h no longer elides. la honte, la haine, la hanche, ma honte, le hibou, and le haut-parleur are the forms the cards accept. l'honte is wrong and does not show (wrong gender). The list is FRENCH_NO_ELISION_LEMMAS in src/engines/articleHelper.ts. Mute h, including horloge, still uses l'. Vocab files were not edited.
- 2026-12-11: French feminine singular nouns that take l' also take mon, ton, and son, not ma, ta, or sa. "ton amie" is correct and "ta amie" is wrong, with no (wrong gender) hint. The h test is the same one the definite article already uses, so it does not separate mute h from aspirated h. Vocab files were not edited.
- 2026-12-10: Spanish "el amigo" accepts "the male friend" on a live Production card, and lists it as also accepted, even when "amiga" is not in the deck. The card reads the linked word from the current vocabulary by id. An older saved copy of the word is replaced at card build. Progress and stats stay on the id. Vocab files were not edited.
- 2026-12-09: Sheets center in the space above the keyboard even when it was already open. The keyboard height is tracked from app launch and read again when a sheet opens. A resized Android window is not shortened a second time.
- 2026-12-09: Production cards with the keyboard open keep a one-line prompt, its sense label, the type field, and the German gender tiles on screen on a 6.1-inch phone. Gender tiles are 75 by 54 on every card that uses them. The word-management row sits on the keyboard. The feedback slot and the hint note stay reserved, so Flip and Submit do not jump. On a shorter phone the prompt scrolls first. French and Spanish correct-answer boxes scroll into view when they do not fit.
- 2026-12-08: English-to-target Production cards show a sense label only when another entry in that language file has the same English prompt, after the gender qualifier. "friend" and "friend (female)" do not clash, so Freund and Freundin no longer show a label. "leaf" no longer shows one. "sheet" still does. Target-to-English still uses a gloss or lemma clash. The topic hide table is unchanged and still wins.
- 2026-12-07: My Lists shows the Study a Topic icon for a curated list, from a stored topic key. The icon lookup is shared. Lists the learner built still use the book icon.
- 2026-12-07: The keyboard collapse tab has a 1-point dark gray outline, #4A4A4F, on the top and sides. The bottom edge stays open so it meets the bar.
- 2026-12-07: Every sheet and dialog is centered in the safe area through one shared frame. Deck Options stays a plain view so the study keyboard is unchanged.
- 2026-12-06: Short confirmations use one banner under the header. It fades in, stays about 2.5 seconds, and does not move the layout. The direction caption and the study-card feedback stay as they were.
- 2026-12-06: Add-word buttons share one filled purple button. The missing-word action is labeled "Add Missing Word" and stays on the right of the Target/English row on Add Existing Word and Build Your Own. It does not wrap onto its own line.
- 2026-12-06: The feedback box and the hint strip keep a fixed slot above Flip and Submit, so the card does not jump when a message appears. Gender tiles are shorter.
- 2026-12-05: Spanish agua, águila, ala, aula, and hambre are shown and accepted with el, and with un or una. Typed apostrophes, dashes, and spaces are normalized before every answer check.
- 2026-12-05: French and Spanish production cards show (wrong gender) in the same note German already uses, when the noun is right and the article is the other gender.
- 2026-12-05: The Body topic figure holds its arms out and stands with a gap between the legs. Culture's icon is #2E9CB0.
- 2026-12-05: Target-to-English accepts a linked word's own "male [word]" or "female [word]" when the other entry stores the opposite prefix on the plain gloss.
- 2026-11-28: Deck Options sits just above the center of the screen. On Build Your Own, Add Word, and Vocab Bank, the bottom bar sits on the keyboard.
- 2026-11-28: Production cards hide a sense label on a single topic list when that topic already makes the label obvious. Build Your Own lists are unchanged.
- 2026-11-28: A tap on the direction slider selects that segment. The track is smaller, the knob sits inside it, and the slider row sits lower.
- 2026-11-26: New Deck in a session leaves out words just removed and the words on screen, then slides the next card in. On Direction, a longer list asks for a size first.
- 2026-11-26: Deck Options asks before a larger size, confirms leaving a word selection, and shows the new deck size on the direction caption. The Production keyboard returns when the sheet closes.
- 2026-11-26: Frequency on a study card is an on-screen sheet, so the Production keyboard stays up.
- 2026-11-26: Adding, removing, pausing, or unpausing a word updates the saved deck for Gender and General Vocab. A short list's deck stays the whole eligible list.
- 2026-11-26: A wrong Production answer outlines the text field in #D93025 with a light red tint, in all three languages.
- 2026-11-26: Build Your Own, Add Word, and Vocab Bank show a keyboard tab on the bottom bar. Category chips on Build Your Own and Add Word are pinned under the search bar again.
- 2026-11-25: Vocab Bank frequency sliders stay in a draft until Save Changes. Back asks before leaving unsaved changes. The word lines are tall enough for descenders.
- 2026-11-25: Category chips on Build Your Own and Add Word scroll with the word list. Word rows are about 52 points tall. Add Word’s missing-word control reads “+ Missing Word”.
- 2026-11-24: The word-list bottom bar drops its home-indicator padding and shadow while the keyboard is open. Build Your Own’s count line says “Minimum 10 words required” until 10 are selected. Add Missing Word moved from Vocab Bank to the Add Word screen.
- 2026-11-24: Word search matches the typed text anywhere in the word. Words that start with it stay first. Add Missing Word entries on Build Your Own stay at the top.
- 2026-11-24: Production feedback keeps a one-line box. Also accepted and the German hints sit in a separate note under it.
- 2026-11-24: French English-to-target son/sa prompts say "his" or "her" at random. A leading "male" or "female" gloss is shown in parentheses. Combined his/her answers are accepted on French-to-English cards.
- 2026-11-24: The session direction control is a three-position slider under Exit Study and Home. It still applies from the next card and does not change the saved direction.
- 2026-11-24: The Body topic icon is a slim figure. Its arms start at the shoulders and angle out from the torso.
- 2026-11-24: Direction shows two summary lines: the whole list, then the current deck. The link is "Change Deck Size".
- 2026-11-24: The Production subtitle is wrapped in one pair of parentheses, such as "(platonic)" or "(platonic · formal)". The gendered prompt "doctor (male)" is unchanged.
- 2026-11-24: A Production sense label shows when another entry in that language's vocabulary file shares the primary English gloss or the lemma. A user-added word is also compared with the user's lists. French formal and informal labels stay.
- 2026-11-21: The Home study-mode cards grow instead of clipping a wrapped subtitle. Android turns off extra font padding on those two lines.
- 2026-11-20: A Production sense label shows only when another word in the same list has the same English gloss. French formal and informal labels stay.
- 2026-11-20: Deck Options can shrink the deck. The user picks the words to remove, the card on screen stays, and those words remain in the list.
- 2026-11-19: Deck Options can grow the deck. New words are added at the end, the card on screen stays, and the next card uses the longer deck.
- 2026-11-19: A one-list session shows a tune icon beside the direction pill. It opens Deck Options, and New Deck uses the existing redraw.
- 2026-11-19: The study header stays above the card. A direction pill changes direction for this session only, starting on the next card.
- 2026-11-19: German-to-English and Spanish-to-English cards no longer accept the other word's English when a gendered pair has different glosses.
- 2026-11-19: The Production feedback box sits above Flip and Submit, so the keyboard does not cover it.
- 2026-11-19: Gender Matching shows the bare noun in German, French, and Spanish. The article is gone before and after the answer.
- 2026-11-19: Relationship Judgment is General Vocab mixed mode only. Its pairs are chosen by relationship type first, and the words can come from the user's other lists.
- 2026-11-19: The Body topic icon is a standing figure drawn with views. The arms hang 30 degrees out from vertical. The circle is unchanged.
- 2026-11-19: Study a Topic is alphabetical. Culture is a muted blue-teal and Connectors is gray. Body stays the standing figure because react-native-svg is not installed.
- 2026-11-17: The sense-label line no longer uses parentheses.
- 2026-11-17: Sense labels that only name a part of speech or a grammatical gender are blank. 71 existing labels were cleared.
- 2026-11-17: French native-to-target Production prompts say "your" for both second-person forms. Informal and formal sit on the sense-label line. Answers are unchanged.
- 2026-11-14: Production cards keep the answer field mounted across cards and reset it when the card id changes, so the keyboard stays up. Gender Matching and Word Relationships still remount.
- 2026-11-14: System alerts are now the in-app confirm sheet. Delete, Start Over, Exit, and the word-removal confirms use the existing red for the confirm button. Set as Default was already that sheet, so it stayed.
- 2026-11-13: Build Your Own and Add Word keep the selection bar above the keyboard. The word list shrinks and still scrolls. Search stays usable, and a row tap still selects without closing the keyboard.
- 2026-11-12: Choose What to Study sorts lists by name. Study a Topic replaces the Body bust with a standing figure and gives the library icons their own muted colors.
- 2026-11-12: Remove, Replace, and Pause wait until the next card is committed before sliding it in, and their confirms are an overlay sheet instead of a system alert.
- 2026-11-12: Study a Topic uses Material Community icons, in the existing purple circle, for the eleven topics that have no designed image.
- 2026-11-12: Deck Size menu overlays instead of pushing the note and Continue. Build Your Own and Add Word select a word on the first tap with the keyboard open. Build Your Own shows “N of 10 words selected” and the Add button says how many more are needed. Direction names the deck against the list total. “Also accepted” is sentence case. My Lists is alphabetical.
- 2026-11-10: Screen titles no longer sit on the Home and Back controls. Those controls keep their size, and their tap targets are at least 44 points. The same header is fixed on the other list and study screens.
- 2026-11-10: Saved word ids are translated once at startup from the bundled rename and merge maps. Lists, paused words, per-word frequency, stats, and both deck stores are covered. Unknown ids are left as they are. frequencyRank is on the vocab type and unused.
- 2026-11-07: Add List is Study a Topic and Build Your Own. A topic reuses a list with that exact name, or creates one. More than 10 words with no chosen size asks for Deck Size once. From a study mode it continues into that list. Random is gone. New Deck on Direction shows "New deck drawn" for about two seconds.
- 2026-11-06: Deck size is chosen when a single list is created, if it has more than 10 words. Several curated lists each take the largest size that fits. The first open uses that size. Older lists still ask once. Change Size updates the list.
- 2026-11-05: A one-list deck that drops to 1–4 words warns once. At 0 words, study stops on “Your Deck Is Empty” until the user starts a new deck or exits. New Deck redraws from the list at the saved size.
- 2026-11-05: In a one-list session, Remove, Replace, and Pause edit the saved deck as well as the live session. Remove and Pause make the deck smaller. Replace keeps the size, or says no other word is available and changes nothing. Reopening the list shows the edited count.
- 2026-11-05: Opening a list continues its saved deck for that study mode. A session is one list. The resume prompt is gone. Deck Size appears only when that list has no saved deck and more than 10 eligible words. Direction shows the list, the word count, Change Size, and New Deck.
- 2026-11-05: A per-list, per-mode deck store is written and migrated from single-list saved decks. Nothing reads it yet, so study still uses the combination store.
- 2026-11-05: Remove, Replace, Frequency, and Pause lift with Flip and Submit when the study-card keyboard is open.
- 2026-11-05: French and Spanish target-to-native answers accept "one" for indefinite articles. French son/sa accepts his or her, and votre’s English answer is "your" without "(formal)".
- 2026-11-05: Search bar is 45 points tall again on Build Your Own and Add Existing Word. Vocab Bank still shares the row with the word count.
- 2026-10-29: Card Frequency uses separate steppers. Save stays off until the three percentages total 100%. The card names in Settings are Gender Matching, Word Relationships, and Production.
- 2026-10-27: Settings has Card Frequency sliders for Matching, Relationship, and Noun Production. They always total 100%, and a session uses that mix.
- 2026-10-27: A study day counts any 5 answered cards, including Matching and Relationship, not only Noun Production.
- 2026-10-27: Home progress card shows a consecutive study-day streak. A day counts after 5 Noun Production answers. From 7 days, a caution mark explains that a long run can hurt learning.
- 2026-10-27: Correct and incorrect answers play a sound on Matching, Relationship, and Noun Production when Sound Effects is on. Flip stays silent.
- 2026-10-27: Settings is on Home via the gear. Sound Effects is stored and on by default. Start Over clears lists, progress, and settings, then returns to Welcome.
- 2026-10-26: Home asks “Pick up where you left off?” when a default list already has a saved deck. Resume opens Direction with that deck. Start Fresh clears it and opens Deck Size. The deck is saved when a session starts.
- 2026-10-26: Set as Default can remove a list as the General Vocab or Gender default. The button stays available when a list is already the default for both.
- 2026-10-25: Build Your Own can add a new word from the word list. The word stays on that screen until the list is confirmed, then it is saved only in that pool. Add List is three cards again.
- 2026-10-25: Curated Lists hides a category when this language already has a curated list named for it, including numbered names like "People 2". Deleting that list brings the category back. Existing lists are left in place.
- 2026-10-25: New Word shows Noun, Verb, Adjective, and Adverb, with Noun selected. Gender mode no longer hides the other three. Splash now uses the Akuity symbol on white. A new TestFlight build is required for the splash.
- 2026-10-25: App icon now points at assets/akuity-icon-symbol-1024.png. Android adaptive background is white. A new TestFlight / EAS build is required before the icon shows on a device.
- 2026-10-20: Exit Study opens Choose What to Study with a Home link. The back chevron stays when that screen is opened from Home or after creating a list.
- 2026-10-20: Noun Production no longer shows the iOS Done bar. Flip and Submit still lift by the status-bar inset so they sit above the keyboard.
- 2026-10-20: Noun Production prompt word is large and centered again. Size 26, Plus Jakarta SemiBold, center. The sense label is centered too. The typing field is unchanged.
- 2026-10-18: Cleanup of leftover system type, #E0E0E0 borders, and the unused starter modal. Naming Confirm buttons and name fields match the designed screens.
- 2026-10-18: Session empty states, the error screen, the Home language sheet, and the Add New Word empty-list box now use the designed type and buttons. Shared button defaults match those screens; designed screens keep their own overrides.
- 2026-10-18: Word-management dialogs visual pass. Frequency and word-picker sheets copy the Set Default dialog. Slider labels use Add New Word’s chip type. Track colors unchanged.
- 2026-10-18: Add Existing Word visual pass. Header, search, chips, word rows, and Add to List copy Build Your Own. Vocab Bank empty line uses Plus Jakarta Regular 14. The paused-words rule uses the card divider color.
- 2026-10-18: Build Your Own visual pass. Header, rows, chips, search, and buttons copy Curated Lists, Vocab Bank, and Add New Word. SearchBar now carries the Vocab Bank search box. Text and selection rules unchanged.
- 2026-10-18: Select Study List visual pass. Header, rows, checkmarks, count, and Continue copy the Curated Lists screen. Text, selection, and navigation unchanged.
- 2026-10-18: Noun Production visual pass. Prompt, typing field, and revealed answer copy the relationship card’s prompt and answer-row styles. Text, validation, and behavior unchanged.
- 2026-10-17: Matching instruction is now "Tap a word, then tap its gender below".
- 2026-10-17: Gameplay visual pass. Matching (1001) and Relationship Judgment (1002) match the four Gameplay frames. Gender tiles are plain blocks in the official gender colors. Card behavior, scoring, and strings are unchanged.
- 2026-10-17: Stats follow-up. Words in Your Lists shows four words, then an amber View More pill that expands the rest in place. Weak has the line "Needs more practice".
- 2026-10-17: Stats visual pass. Matched Current and Lifetime, with data and empty, to the four Statistics frames (Lifetime with-data is node 9:1254). "Longest Streaks" and "1st Attempt" stay. Stats math and the opening tab are unchanged.
- 2026-10-15: Curly apostrophes in user-facing strings. Stats visual pass stopped: the with-data Lifetime frame is named "Stats - Lifetime Stats " (trailing space), not "Stats - Lifetime Stats".
- 2026-10-15: Get Started visual pass. Matched the welcome screen to Figma "Get Started". The personalize subtitle stays off. Name entry, the disabled rule, and navigation are unchanged.
- 2026-10-15: Add List Part B follow-up. Dialog Cancel is a purple outline. The Already Default badge uses the book or the gender icon for the mode already set. Study Direction title is "General Vocabulary".
- 2026-10-15: Add List Part B visual pass. Matched Deck Size, Study Direction ("General Vocab 4"), Set Default, and Already Default to those four frames. Strings unchanged. Copy differences are listed in the session report.
- 2026-10-15: Add List correction pass. Re-read Figma "Add List", "Curated Lists Words 2", and "Add New Word 2" (not rate-limited). Replaced stand-in icons and colors with the frame assets. Approved strings only: curated button includes the selected count, Add New Word placeholders, Title Case chip labels, and "Save Word".
- 2026-10-14: Add List visual pass against Figma "Add List", "Curated Lists 2", "Curated Lists Words 2", "Random List 1", and "Add New Word 2". Strings unchanged. Curated Lists Words 3 was not used.
- 2026-10-14: My Lists follow-up. Subtitle under the header, empty state pinned to frame y=345, and list icons by curated category name (People, Home, Animals, Basic Words) with the book icon otherwise.
- 2026-10-14: V0 is locked to light mode. `app.json` `userInterfaceStyle` is `light`. Screens resolve `Colors.light` only. Dark palette values stay in `constants/theme.ts` and are unused. A new native build is required before TestFlight/EAS installs pick up the system appearance lock.
- 2026-10-14: Home matched to Figma Home 5C (visual only). Inter and Plus Jakarta Sans load in the root layout before the first screen, with a 3-second fallback to the system font. Gender card uses the two-gender icon for Spanish, French, and no language, and the existing three-gender icon for German. Language flags are circular images. View Details uses a separate arrow icon. App wording was not copied from Figma.
- 2026-10-14: My Lists visual pass against Figma "My Vocabulary 2B" and "No List Yet". Behavior, navigation, and existing strings unchanged. New copy from Figma was not added.
- 2026-10-12: Capitalization sweep across UI strings, plus Home copy: "Welcome, {name}!", "General Vocabulary", "Your Progress", "View Details →". Error and confirmation sentences were left as written.
- 2026-10-12: Home follow-up. Globe on the language card, chart badge on the progress card, book icon on My Vocabulary, existing "Select language" caption, uppercase metric labels, measured card and button sizes. Still no new copy.
- 2026-10-12: Home visual pass. Updated `constants/theme.ts` to the designer palette (light). Restyled the dashboard only: spacing, type, language card, purple mode cards, progress card, amber My Vocabulary button. No copy changes. Other screens pick up the shared tokens but were not edited.
- 2026-10-10: Removed development `console.log` diagnostics from My Lists, vocab loading, Card 1002, Card 1006, and vocab-bank sorting. Left `console.error` and `console.warn` for real failures.
- 2026-10-10: Removed the development-only Reset App Data button from the dashboard (handler, styles, and Living Spec notes).
- 2026-10-05: Created CLAUDE.md and STATUS.md from summaries of the main, redesign, and vocab chats.
