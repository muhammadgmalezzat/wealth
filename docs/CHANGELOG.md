# Changelog

Each entry: date · app version (`app.json`) · persisted data version (`store/migrations.ts`)
· what changed for users · what changed technically. Newest first. Reconstructed from the git
history up to `ad66d8c`; "Unreleased" covers work not committed yet.

---

## Unreleased — 2026-12-03 · branch `analytics-insights` · 1.2.0 (OTA) · data v10 (no migration) — Phase 5b review follow-ups

Not released.

*For users*
- ملاحظة «السيولة قلّت» بقت بتبص على كل اللي في حساباتك (المحجوز + الحر)، فالحجز لهدف مبقاش بيطلّعها غلط.
- أقسام التحليلات في سطر واحد بيتسحب يمين وشمال، من غير ما أي اسم يتقطع أو ينزل سطر، والقسم المختار بيبان دايماً.

*Technical*
- `insights.ts` rule `liquidity_drop` reads `metrics.liquid` at both recorded ends (was `freeMoney`); copy and target
  («الثروة») updated.
- New `ChipScroller` (`components/ui/Chip.tsx`; `Chip` gains `single`) and pure `chipScrollOffset`
  (`components/ui/chipScroll.ts`); the Analytics section chips use it.
- Deleted the unused `analytics.insights` (+ `Insight`, `InsightTarget`, `MAX_INSIGHTS`, its thresholds) and its 7 tests.
- Tests: +3 (a large reservation without spending never fires; it fails against the old rule; scroll offset); 803 pass.

---

## Unreleased — 2026-12-03 · branch `analytics-insights` · 1.2.0 (OTA) · data v10 (no migration) — health indicators and insights (analytics Phase 5b)

Not released. Branched from `analytics-goals` (d938415, Phase 5a), which is not merged into `main` yet.

*For users*
- قسم جديد في التحليلات: **المؤشرات**. كل مؤشر لوحده من غير درجة مجمّعة: معدل التحويش، الفلوس الحرة تكفي كام شهر، صندوق
  الطوارئ، الدخل يغطي الأساسيات، الالتزام بالخطة، شهور الفايض والعجز، الأهداف اللي في ميعادها. كل واحد فيه «إزاي اتحسب».
  «فلوسك تكفي لحد إمتى» اتنقلت هنا بنفس أرقامها.
- **الملاحظات** اتعملت من جديد: أهم ٣ تحت «نظرة عامة» وشاشة فيها كلها. كل ملاحظة بأرقامها والفترة، وبتطلع بس لما البيانات
  تكفي.
- A new Analytics section, **Indicators** (no composite score; each with «how it's calculated»), and rebuilt
  **insights** (top 3 on the Overview, all on their own screen), each with its numbers, period and a target screen.

*Technical*
- New `store/health.ts` (`healthView`, `completeMonthsBefore`, `averageMonthlySpending`), `store/insights.ts`
  (`insightsFor`, `rank`, 12 rules, every threshold an exported constant), `components/analytics/{HealthSection,
  InsightList}.tsx`, `healthUi.ts`, `insightsUi.ts`, `app/insights.tsx`; `periods.isPeriodPreset`; the Analytics tab
  reads `?section=`.
- `MoneySections.InsightsSection` removed; `RunwaySection` moved from «الثروة» to «المؤشرات» (`WealthView.runway`
  removed); the old `analytics.insights` is unused (kept with its tests pending approval).
- No schema change, no data version bump.
- Tests: `tests/insights.test.ts` (30); 807 pass; `tsc`, `expo lint`, `check:release` clean. Not yet checked in a
  browser or on a device.

---

## Unreleased — 2026-12-03 · branch `analytics-goals` · 1.2.0 (OTA) · data v10 (no migration) — the «الأهداف» tab (analytics Phase 5a)

Not released. Branched from `analytics-wealth` (423085f), which is not merged into `main` yet.

*For users*
- قسم جديد في التحليلات: **الأهداف**. فيه: المحجوز والحر (بنفس أرقام «نظرة عامة»)، الحركة في الفترة (اتحوّش / اتصرف من
  صناديق / اترجّع، كل واحد لوحده)، كارت لكل صندوق (المبلغ، فاضل قد إيه، المطلوب في الشهر لو فيه ميعاد، التاريخ المتوقّع أو
  ليه مفيش)، التحويش كل شهر، والأهداف اللي اتحققت والمؤرشفة في قايمة مقفولة.
- «الصناديق» اتنقلت من «الإنفاق» لـ«الأهداف» بنفس أرقامها.
- A new Analytics section, **Goals**: reserved vs free, the period's contributions / fund spending / releases kept
  apart, a card per fund (with required monthly and the estimated date or why there is none), monthly contributions,
  and the achieved / archived funds. The funds section moved here with the same numbers.

*Technical*
- New `store/goals.ts` (`goalsView`), `components/analytics/{GoalsSection.tsx,goalsUi.ts}`; `fundsProjection` gains the
  additive `paceMonths` and `hasSaving`; `MoneySections.FundsSection` removed (its cards live in `GoalsSection`).
- Composition only: reserved / free / liquid are the Overview's; Σ per-fund reservations = reserved (tested in EGP, SAR,
  USD); the cards are `fundsProjection` unchanged.
- No schema change, no data version bump.
- Tests: `tests/goals.test.ts` (31); 777 pass; `tsc`, `expo lint` and `check:release` clean. Not yet checked in a
  browser or on a device.

---

## Unreleased — 2026-12-03 · branch `analytics-wealth` · 1.2.0 (OTA) · data v10 (no migration) — «الثروة» follow-ups (Phase 4 review)

Not released.

*For users*
- كل نسبة في «الثروة» مكتوب جنبها هي من إيه: «من كل اللي تملكه» أو «من صافي الثروة».
- سطر الذهب في «العملات» بقى فيه قيمته بعملة العرض جنب الجرامات.
- الفلوس الحرة في التحليلات كلها (نظرة عامة، قارن، الثروة) = السيولة − المحجوز، فالرقم واحد في كل مكان والمجموع مظبوط
  دايماً (قبل كده ممكن كان يفرق قرش لو عندك أكتر من عملة).

*Technical*
- `history.valuePosition().freeMoney` = liquid − reserved in the reporting currency (was each currency's free amount
  valued separately, which could differ by a rounding cent with several currencies: two SAR accounts of 0.01 → 0.26 vs
  0.25). One definition for the Overview cards and sparklines, Compare (Mode B) and «الثروة»
  (`wealthView().liquidity.free` reads it). Selectors outside Analytics (`unassignedByCurrency`, `runway`, Home)
  unchanged. `liquidTenths` is null when an account is below zero.
- `wealthUi`: `SHARE_BASES`, `shareBaseCaption`, `shareWithBase`, `goldExposureValue`; the concentration line names its
  base.
- Tests: `tests/wealth.test.ts` 45 (+6); `tests/overview.test.ts` +4 (both tabs show identical free money in three
  currencies; a recorded day follows the rule); 746 pass.

---

## Unreleased — 2026-12-03 · branch `analytics-wealth` · 1.2.0 (OTA) · data v10 (no migration) — the «الثروة» tab (analytics Phase 4)

Not released. Branched from `analytics` (6a2d3ed), which is not merged into `main` yet.

*For users*
- قسم جديد في التحليلات: **الثروة**. فيه: ثروتك متقسّمة إزاي (دايرة بالحسابات البنكية والكاش والمحافظ والذهب والعملات،
  وتحتها الحساب لحد صافي الثروة)، سيولة ولا أصول (وجوه السيولة المحجوز والحر)، العملات (كل عملة بمبلغها وقيمتها ونسبتها
  وسعر الصرف)، الحسابات مترتبة، الذهب (الوزن بكل عيار، القيمة، التكلفة والفرق للذهب اللي متسجلة تكلفته بس، ونسبته من
  ثروتك)، ورسومات لقيمة الذهب ولتكوين ثروتك يوم بيوم من السجل اليومي.
- «فلوسك تكفي لحد إمتى» و«خريطة فلوسك» (حسب البلد) اتنقلوا من «الإنفاق» لـ«الثروة» بنفس أرقامهم.
- ذهب من غير تكلفة متسجلة مبقاش بيبان كأنه كله مكسب: مكتوب عليه «التكلفة مش متسجلة».
- A new Analytics section, **Wealth**: today's composition (with the reconciliation down to net worth), liquid vs
  non-liquid and reserved vs free, currency exposure with rates, ranked accounts, gold analytics (cost only where
  recorded), and gold value / composition over time from the daily history. Runway and the by-country money map moved
  here unchanged.

*Technical*
- New `store/wealth.ts` (`wealthView`, `hasRecordedCost`, `CONCENTRATION_NOTE_TENTHS`), `components/analytics/
  {WealthSection.tsx,wealthUi.ts}`; `seriesLayout.ts` gains `stackedLayout`; `NetWorthChart` gains optional `color`,
  `fill`, `title`; `MoneySections.MoneyMapSection` replaced by `LocationSection` (by country only).
- Composition only, no new formula: live selectors per item (INV-7), history from `netWorthDailySeries`. Net worth =
  the Overview's, gold value = the Assets screen's, shares = 1000 tenths (tested in EGP, SAR, USD).
- One intended number change against the old money map: gold without a recorded cost (`purchaseCost.amount` 0) no
  longer contributes a cost of 0 and a gain equal to its value; its cost and difference are «مش متسجلة».
- No schema change, no data version bump.
- Tests: `tests/wealth.test.ts` (39); 736 pass; `tsc`, `expo lint` and `check:release` clean. Not yet checked in a
  browser or on a device.

---

## Unreleased — 2026-11-26 · branch `analytics` · 1.2.0 (OTA) · data v10 (no migration) — the «الإنفاق» tab redesigned (analytics Phase 3)

Not released.

*For users*
- «الإنفاق» بقى بنفس اختيار الفترة بتاع «نظرة عامة». فيه: دايرة «فلوسك راحت فين» وتحتها كل البنود مترتبة، المصروف يوم
  بيوم بخط المتوسط، «قارن بند» بين فترتين، المصروف حسب الحساب والعملة، و«اتدفع منين» (صناديق / فلوس حرة / لمرة واحدة).
  الملاحظات وخريطة فلوسك وفلوسك تكفي لحد إمتى والصناديق زي ما هي.
- «صافي الثروة عبر الوقت» بقى زرار **شهري** في كارت صافي الثروة (كل نقطة تقديرية).
- «Spending» now uses the shared period selector, with a category donut and ranked list, a daily trend, a category
  comparison, spending by account / currency and where it was paid from. Net worth over time is the hero's «شهري» view.

*Technical*
- New `store/spending.ts` (`spendingView`, `legacyPeriodOf`, `compareCategory`), `store/shares.ts` (`categoryShares`,
  `largestRemainder`; the footprint now builds on them), `components/analytics/{SpendingSection.tsx,spendingUi.ts}`;
  `store/analytics.ts` gains `spendingByDay`, `spendingByAccount`, `spendingByCurrency` (same scan rows);
  `seriesLayout.ts` gains `donutSlices`, `sliceAt`, `singleBars`; `overview().monthly`; `NetWorthChart` generalized.
- Removed `AnalyticsControls`, `SankeyChart`, `TrendSection`, `BreakdownSection`, `NetWorthSection`.
- No number changes against the old screen (tested for every preset × three currencies × the one-time toggle), except
  rows dated after today, which the measured period (Phase 1b) leaves out.
- Tests: `tests/spending.test.ts` (14); `richWorld` moved to `tests/fixtures/synthetic.ts`; 697 pass.

---

## Unreleased — 2026-11-26 · branch `analytics` · 1.2.0 (OTA) · data v10 (no migration) — Overview charts (analytics Phase 2b)

Not released.

*For users*
- «نظرة عامة» بقى فيها **التدفق الشهري** (أعمدة الدخل والمصروف لكل شهر أو أسبوع، بالمتوسطات وعدد شهور الفايض والعجز)،
  و**بصمة الإنفاق** (أكبر ٤ بنود والباقي، بالنسب والمبالغ والتغيّر)، وخطوط صغيرة جوه كروت الدخل والمصروف والصافي.
  كل ده من المعاملات المتسجّلة، فبيبقى دقيق من أول يوم.
- Overview now has income-vs-spending bars, a spending footprint and sparklines, all from recorded transactions.

*Technical*
- New `store/cashflowCharts.ts` (`cashflowChart`, `spendingFootprint`), `components/analytics/{CashflowBars,
  SpendingFootprintCard,Sparkline}.tsx`, `categoryIcons.ts`; `seriesLayout.ts` gains `groupedBars`, `slotAt`,
  `sparkLayout`; `overview()` gains `cashflow`, `sparkline`, `footprint`, `pointSparks`; `SeriesPoint.metrics`.
- Theme token `chartLime`; reserved money drawn in `primary900` (gold stays for gold).
- A card whose previous side is missing now says so («مفيش دخل في الفترة اللي فاتت»).
- Tests: `tests/charts.test.ts` (17); 683 pass. `tsc`, `expo lint` clean.

---

## Unreleased — 2026-11-26 · branch `analytics` · 1.2.0 (OTA) · data v10 (no migration) — Overview tab and Compare screen (analytics Phase 2)

Not released.

*For users*
- التحليلات بقت فيها **نظرة عامة**: اختيار الفترة من فوق («الشهر ده ▾») بكل الفترات ومنها **دورة الراتب**، صافي ثروتك
  وتغيّره ورسم يوم بيوم من السجل اليومي (الأيام الفاضية بتفضل فاضية)، ٦ كروت (الدخل، المصروف، الصافي، معدل التحويش،
  الفلوس الحرة، المحجوز) كل واحد بمقارنته، و«فلوسك فين».
- شاشة جديدة **قارن وضعك المالي**: فترة بفترة أو تاريخ بتاريخ، مع زرار تبديل.
- التحليلات القديمة كلها زي ما هي تحت **الإنفاق**.
- Analytics now opens on **Overview** (period pill incl. pay cycle, net worth with a daily chart that keeps gaps, six cards
  with comparisons, the money position) and has a **Compare** screen (period vs period, date vs date, swap). The existing
  sections are unchanged under «الإنفاق».

*Technical*
- New `store/overview.ts`, `components/analytics/{OverviewSection,NetWorthChart,PeriodSheet,CompareRow}.tsx`,
  `overviewUi.ts`, `seriesLayout.ts`, routes `app/compare.tsx`, `app/analytics-metric.tsx` (placeholder). Engine:
  `netWorthDailySeries`, `pointValues`, point metric `nonLiquid`, `resolvePeriodChoice`, `selectors.transactionAccountEffects`
  (shared by `accountNetFlow`, no output change). Chart drawn with `react-native-svg` (no new dependency).
- Decision 3: the threshold only sets the arrow / colour («مستقر»); the change amount is always shown.
- Tests: `tests/overview.test.ts` (23) + `tests/fixtures/synthetic.ts`; 666 pass. `tsc`, `expo lint` clean; web walkthrough
  of a production export (synthetic seed) without console errors.

---

## Unreleased — 2026-11-26 · branch `analytics` · 1.2.0 · data v10 (no migration) — analytics engine (Phase 1b)

Not released. Engine only: **no visible change** (nothing on screen uses it until Phase 2), no data version change.

*For users*
- Nothing changes on screen.

*Technical*
- New `store/periods.ts` (all presets incl. Saturday weeks and the pay cycle from salary receipts with 20-day grouping
  and a manual cycle-start preference; previous periods; coverage; D10 elapsed-days alignment), `store/comparison.ts`
  (change rules without NaN / ∞ on zero, negative and sign-flipped bases, percentage points for rates; Mode A period
  side and period comparison with the «من صندوق» split, the D4 savings rate, notes and categories), `store/history.ts`
  (Mode B positions from daily snapshots / today / labelled ledger reconstruction, valuation equal to the live
  selectors, historical vs constant prices), `store/memo.ts` (identity-keyed memoization).
- New optional settings `analyticsPeriod` (D6) and `payCycleStartOverride` (D1) with op / action
  `setAnalyticsPreferences`; optional fields, round-trip through backups, **no data version change**.
- `selectors.isContribution` exported (the existing Q6 rule of `fundContributed`; no output change).
- Tests: new `tests/analyticsEngine.test.ts` (60), added to `npm run test:logic`; 643 tests pass, every existing test
  unchanged. `tsc` and `expo lint` clean.

---

## 1.2.0 · data v10 · released (OTA) — daily snapshot history (analytics Phase 1a)

Released after on-device verification. Design: `docs/architecture/PROFESSIONAL_ANALYTICS_AND_COMPARISON_DESIGN.md` (Phase 1a).

### Release notes

**بالعربي**
- **السجل اليومي:** التطبيق بقى بيسجّل وضعك مرة في اليوم (أرصدتك، المحجوز للصناديق، الذهب، والأسعار) عشان التحليلات الجاية تقدر تقارن وضعك بين يومين. بيبدأ من يوم التحديث، ومفيش أي يوم قبله بيتخمّن.
- النسخة الاحتياطية بقت بتشيل السجل، والاستعادة بترجّعه.
- مفيش أي رقم في التطبيق اتغيّر.

**In English**
- **Daily history:** the app now records your position once a day (balances, money reserved for funds, gold, prices), so the
  coming analytics can compare two dates. It starts on the day of this update; no earlier day is guessed.
- Backups now carry the history, and restoring brings it back.
- No number anywhere in the app changes.

### Data, compatibility and rollback
- **Data v9 → v10**, step-tracked and fail-closed like v8/v9 (`settings.v10Step`, `store/migrateV10.ts`). The ledger value
  only gains the marker; every v9 number is unchanged (oracle diff 0). `@wealth_finance_state_backup_v9` is written
  before migrating.
- The history lives under its **own key** `@wealth_daily_snapshots`, never inside the ledger, so a damaged or oversized
  history can never stop the ledger from loading (recording just pauses; the stored value is left untouched).
- **Backups are schemaVersion 10** and carry the history; a v10 file in a v9 app is refused (UNSUPPORTED_VERSION);
  v0–v9 files restore with no history; a damaged history in a file is left out and the ledger still restores.
- **OTA rollback is not a data rollback:** after this update a v9 build fails closed on the phone's v10 data (by
  design, as for v9). Fix forward, or restore `@wealth_finance_state_backup_v9` / an exported backup on a v9 build.
- Before updating: export an encrypted backup.

*For users*
- Settings → البيانات → «السجل اليومي»: from when it records and how many days; «ابدأ سجل جديد» only if it is damaged.
- Backup restore preview shows «السجل اليومي» (days in the file, «مفيش», or «مش سليم»).

*Technical*
- New: `store/dailySnapshots.ts` (pure: compact record format with interned ids and `SAME` sections, build / upsert one
  record per date, validation that never throws, size planning), `store/useDailySnapshots.ts` (own key, load after the
  ledger hydrated, serialized writes, restore / quarantine), `store/migrateV10.ts`; op `currentRateSnapshot` + finance
  action `ensureCurrentRateSnapshot`; `SnapshotRunner` also watches reservations, unresolved movements and funds;
  `createBackup({ dailySnapshots })`, `OpenedBackup.daily`, `BackupPreview.dailyDays`; Settings row; settingsUi
  helpers (`dayCountPhrase`, `dailyLogLine`, `dailyPreviewLabel`, `dailyLogBroken`).
- Tests: new `tests/dailySnapshots.test.ts` (42 tests) added to `npm run test:logic`; existing version-specific tests
  updated for v10. 583 tests pass; `tsc` and `expo lint` clean; a production Android export builds.
- Storage size (synthetic heavy user, every balance and the gold price moving daily): ≈ 553 bytes/day ≈ **197 KB/year**;
  cap 1.5 MB ≈ 7 years. Found while measuring: a 20,000-transaction ledger is ≈ 6.4 MB as one value (TECHNICAL §15).
- Docs: TECHNICAL (daily history, persistence keys, migrations, backups, tests, limitations), USER_GUIDE («السجل اليومي»),
  the design doc (approved decisions, D1 override, D14, P7, the separate key).
- This entry also fixes the heading of the goals-upgrade entry below (it was released; D13).

---

## 1.2.0 · data v9 (no migration) · released (OTA) — spending from a fund, goals achieved (branch `goals-upgrade`, merged in `4525885`)

### Release notes

**بالعربي**
- **اصرف من صندوق:** لما تشتري الحاجة اللي كنت محوّش لها، اختار «من صندوق» في شاشة المصروف؛ الفلوس بتتاخد من الصندوق وفلوسك الحرة مش بتتلمس. لو حذفت المصروف، الفلوس بترجع للصندوق لوحدها.
- **تدفعه منين؟** لما المصروف أكبر من فلوسك الحرة، التطبيق بيسألك: من صندوق، ولا من الفلوس الحرة الأول وسلفة من صندوق. مفيش اختيار جاهز.
- **تم الهدف 🎉:** لما توصل لهدفك علّمه «تم الهدف»، وقرّر الباقي ترجّعه ولا تسيبه. الأهداف اللي اتحققت في «أهداف اتحققت»، وتقدر ترجّعها مفتوحة. التطبيق عمره ما بيقفل هدف لوحده.
- الهدف اللي اشتريت منه بيفضل «وصل» ومش بيطلب فلوس زيادة. والصرف من صندوق على اللي كان بيتحوّش له مبقاش بيقلّل «اللي اتحوّش» الشهر ده.

**In English**
- **Spend from a fund:** when you buy what you saved for, pick «من صندوق» on the expense sheet; the money comes from the fund and your free money is untouched. Deleting the expense gives it back to the fund automatically.
- **«تدفعه منين؟»:** when an expense is bigger than your free money, the app asks: from a fund, or free money first with the rest borrowed from a fund. Nothing is preselected.
- **«تم الهدف 🎉»:** mark a goal done when you reach it and choose whether to release or keep what is left. Achieved goals move to «أهداف اتحققت» and can be reopened. The app never closes a goal by itself.
- A goal you bought from keeps its progress and asks for nothing more; spending a fund on its purpose no longer lowers the month's «اتحوّش».

### Release checklist (every OTA)
1. Merge into `main`; `npm run test:logic`, `npx tsc --noEmit`, `npx expo lint`.
2. **`npm run check:release` — must print PASS.** It fails if anything from the private `store/seed.local.ts` is in the
   production bundles. Never run `eas update` after a FAIL.
3. On the phone: an encrypted backup (Settings → البيانات → تصدير نسخة), kept off the phone.
4. `eas update` (preview environment), then the post-update checks.

### Privacy fix (ships with this release)
- `store/seed.local.ts` (real opening data, git-ignored) was bundled into every build / OTA made on the owner's machine.
  It is now loaded only in development (`if (__DEV__)`), so production bundles never contain it; production starts from
  the synthetic example seed. `.easignore` now also excludes it and real backups from EAS uploads. New guard
  `npm run check:release` (before the fix: FAIL, 20 of 23 private markers in all three bundles; after: PASS).
- «استيراد البيانات الافتتاحية» is **hidden in production** (and the store action refuses it there), so sample data can
  never be imported over real data; it stays in development builds. A fresh install starts from the sample data; real
  data comes back only from a backup.

### Data, compatibility and rollback
- **Data version unchanged: v9, no migration.** The only stored addition is an optional `Fund.achievedAt`; fund spending uses
  the existing v9 `spend` movements.
- **AC-9 compatibility gate (passed):** the released v9 code (`1c8f5b8`) was run, read-only, on a goal carrying `achievedAt`
  and kept it on all 11 write paths (rename, edit, delete another fund, allocate, withdraw, reallocate, transfer,
  sinking payment, restore, seed import, encrypted backup round trip); today's code passes the same test.
- **Rollback path:** an OTA back to `1c8f5b8` reads everything correctly: no data is lost and nothing needs clearing. What
  goes back to the old behaviour there: deleting an expense paid from a fund no longer returns the money to the fund
  automatically; achieved goals look like active goals again (suggestions, nudges) until a forward update; goal progress
  and the month's saving pace use the old figures; the new screens are gone. Re-publishing this release restores all of it.

*For users*
- حذف مصروف اتدفع من فلوس صندوق (زي «اتدفعت» لمصاريف دورية) بقى بيرجّع الفلوس للصندوق لوحده، والموعد الجاي مش بيرجع لورا. وتعديل مبلغه بيظبط اللي اتاخد من الصندوق.
- الصرف من صندوق على اللي كان بيتحوّش له مبقاش بيتحسب كأنك سحبت من التحويش: «اللي اتحوّش» الشهر ده وحالة الصندوق (متأخر / متقدم) بقوا مش بيتأثروا بيه.
- لما هدف يوصل لمبلغه، الرئيسية بتسألك «وصلت لهدف «…»؟». التطبيق عمره ما بيقفل الهدف لوحده.
- **من صندوق** في شاشة المصروف: اشتري الحاجة اللي كنت محوّش لها من فلوس الصندوق، وفلوسك الحرة مش بتتلمس.
- **تدفعه منين؟** بدل «محتاج تغطية» لما المصروف أكبر من فلوسك الحرة: «من صندوق» أو «من الفلوس الحرة الأول»، ومفيش اختيار جاهز.
- **تم الهدف 🎉** (ترجّع الباقي أو تسيبه)، و**أهداف اتحققت** في الصناديق، و**رجّعه هدف مفتوح**.
- الهدف اللي اشتريت منه الحاجة بيفضل «وصل» (اللي اتصرف بيتحسب)، والسلفة منه بتقلّله.

*Technical*
- `OpOptions.spend` (fund money spent on the expense, applied before the cover gate), `planSpend`, `selectors.spendOf`;
  `addTransaction` / `updateTransaction` / `confirmOccurrence` apply it; edit re-applies the expense's fund(s), delete
  removes its spend movements (money back to the fund, tombstoned); `paySinkingFund` on the same stage (same movement).
- INV-12 (`spendViolations`, in `assertInvariants`); new code `SPEND_INVALID`.
- Tests 497 → 510 (+ the D4 fuzz with fund spending). Frozen oracle unchanged.
- Step 2: a cover shortfall caused by an expense carries `ExpenseContext` (amount, free money before, the funds, the
  from-funds bounds) for the «تدفعه منين؟» sheet; pure `expenseSplit` / `defaultExpensePicks`. No behaviour change: the
  same shortfalls, amounts and proposals as before. Tests 510 → 517.
- Step 3: `Fund.achievedAt?` (no migration; the released v9 code keeps it on every write path — rollback simulated);
  `achieveFund` / `reopenFund`; `FUND_ACHIEVED` / `FUND_NOT_A_GOAL`; INV-13 (`achievedViolations`); `fundsByPriority`
  excludes achieved goals; `achievedFunds`, `fundSpent`, `fundContributed`, `fundPurchases`; Q6: `countsAsSaving` excludes
  'spend'; Next Best Action `goal-reached-<id>` (Q8). Tests 517 → 529 (+ fuzz).
- Step 4: goal progress basis `fundProgressAmount` (goals: held + spent; covers lower it; emergency / sinking unchanged);
  UI: «من صندوق» picker, «تدفعه منين؟», `AchieveSheet`, achieved state on the fund screen, «أهداف اتحققت», the fund-spend
  chip, purchases list, Q6 figures; `fundsSummary` keeps achieved leftovers in «إجمالي المحجوز»; helpers in
  `components/funds/goalsUi.ts`. Tests 529 → 538. Web export builds.
- Step 5 (release prep): release notes, the compatibility and rollback notes above; final full run 538 tests, tsc, lint,
  web export.

---

## 1.2.0 · data v9 · released 2026-11-24 (OTA)

«فلوس ليّا» (money owed to me), shipped from branch `stage-1`.

> **This release ships two things:** data **v9** (receivables, below) **and the stage-1 restore-safety fixes** (the
> 2026-11-23 entry below, merged but never shipped). Both go out in ONE `eas update` to the 1.2.0 build; no native
> change, so no new build and no version bump.
>
> **Before updating:** export an **encrypted backup** from Settings → البيانات → تصدير نسخة, right before the update. It
> is a v8 file. The first launch then migrates the data to v9 (only an empty «فلوس ليّا» list is added; every number stays
> the same) and keeps the untouched v8 payload as `@wealth_finance_state_backup_v8`.
>
> **Rollback path:** clear the app's data, then restore the encrypted v8 backup taken right before the update
> (Settings → البيانات → استعادة نسخة). Publishing the old v8 code again does **not** undo the migration by itself: v8 code
> refuses v9 data (fail-closed: an error screen, nothing overwritten) instead of silently dropping receivables. So if
> the v8 code is republished, the same two steps apply after it: clear app data, restore the v8 backup. If the v9 code
> stays, those two steps bring the data back to exactly what it was before the update (the backup migrates again).

*For users*
- جديد في **الأصول**: قسم **فلوس ليّا** (عليه «غير محصّل») للفلوس اللي ليك عند حد ولسه ماوصلتش (مرتب متأخر، فلوس سلّفتها). مش داخلة في الأصول ولا صافي الثروة ولا الصناديق ولا «تقدر تصرف بأمان»؛ بتشوف الإجمالي بكل عملة، وقيمته التقريبية بعملة العرض للمعلومية بس.
- **سجّل تحصيل** (كله أو جزء) في حساب بنفس العملة وبيوم ما وصل: بيتسجّل دخل عادي وعليه «عن شهر …». لو اتدفع زيادة أو بعملة تانية، الشاشة بتقولك تعمل إيه.
- بعد التحصيل، لو صناديقك ناقصة بتفتحلك **كمّل الصناديق** باقتراح من نفس الحساب تقدر تعدّله أو تلغيه. مفيش حاجة بتتحجز لوحدها.
- **اشطبها** لو مش هتوصل (من غير أي فلوس)، و**رجّعها مفتوحة** لو غيّرت رأيك. الحذف بس لو مفيش تحصيلات.
- الرئيسية بتفكّرك لما مرتب يتأخر عن ميعاده («مرتب … لسه ماوصلش» ← **سجّل التحصيل**)، وتقدر تأجّلها يوم بـ «بعدين».
- **كمان في الإصدار ده (من ٢٣ نوفمبر):** كلمة سر غلط أو ملف نسخة بايظ بقوا بيطلّعوا رسالة واضحة، وبياناتك الحالية مش بتتلمس.

*Technical*
- Data v9: `Receivable { id, label, kind: salary|other, forMonth?, amount, currency, dueDate?, note?, writtenOffAt?,
  createdAt, updatedAt }` (status derived; only the write-off stored), `receivables` collection, tombstone entity
  `receivable`, optional `receivableId` / `forMonth` on income transactions, `settings.v9Step`.
- `store/migrateV9.ts`: ordered idempotent sub-steps like v8 (step 1 `receivables`), fail-closed;
  `CURRENT_VERSION = 9`; `migratePersistedState` ends every chain with `applyV9Steps`; the store's `normalize` completes
  v9 payloads (copy under `…_backup_v9_before_step_N` first); `migrate` keeps `…_backup_v8` as before.
- INV-9…11 in `store/invariants.ts` (`receivableViolations`, `assertReceivableInvariants`; `assertInvariants` checks
  INV-5 and INV-9…11); `receivableCollected` selector.
- Backups: `dataOf` exports receivables; `hasStateShape` requires the list; `openBackup` refuses broken receivable
  links (`INVALID_FILE`). `replaceAllData` handles the collection (tombstones) and tolerates a seed without it.
- Tests 447 → 474 (invariants, migration on every oracle fixture with the v8 report unchanged, hydration, backups,
  restore safety).
- Step 2: operations `addReceivable`, `updateReceivable`, `deleteReceivable`, `writeOffReceivable`, `reopenReceivable`,
  `collectReceivable` (an income through `addTransactionCore` + `settle`); receivable link rules in
  `validateIncomeExpense`; `updateTransaction` keeps the link; selectors (collected, remaining, status, overdue, totals
  per currency, informational value, Q5 duplicate, Q8 refill suggestion); 10 error codes with Arabic text (amounts in the
  message). The persist hooks moved to `store/persistMigration.ts` (no behaviour change) so the tests run the real code.
  Tests 474 → 491, incl. "a collection equals the same income typed by hand" and the fuzz over receivable operations.
- Step 3: store actions; Assets «فلوس ليّا» section (first titled «مستحقات», renamed in step 4); `ReceivableSheet`, `CollectSheet` (same-currency accounts, Q2 / Q3 notes,
  then the Q8 refill through `AssignSheet`'s new prefill props); collection chips and type / currency lock in
  `TransactionRow` / `TransactionSheet`; Next Best Action `receivable-<id>` (rule 4, dismissible) → Home opens `CollectSheet`;
  pure helpers in `components/assets/receivablesUi.ts`. Tests 491 → 497. Web export builds.
- Step 4: user-facing rename to «فلوس ليّا» (section, sheets, buttons, error messages; «المستحقات» only for due recurring
  items). Browser check on synthetic data (12-step QA list, 360 px and 320 px): fixed a crash opening the add sheet
  (`ReceivableSheet` under the React Compiler: optional-prop reads compiled into unconditional ones) and a cut-off
  «اتحصّل X من Y» on small phones (moved beside the status chip, `receivableProgress`). Dry run v8 → v9 on the synthetic
  fixtures: oracle report diff 0, everything but the new list and marker deep-equal. Tests 497.

---

## 2026-11-23 · 1.2.0 · data v8 — post-release cleanup: backup restore safety

> On `stage-1`, **not shipped yet**: these restore-safety fixes ship in the same OTA as data v9 («فلوس ليّا», entry above).

*For users*
- كلمة السر الغلط بقت بتقول «كلمة السر غلط أو الملف تالف» (التشفير مش بيقدر يفرّق بين الاتنين).
- ملف نسخة بايظ أو ناقص أو متعدّل بقى بيطلّع «الملف ده مش نسخة احتياطية سليمة من حصّالة» بدل «حدث خطأ غير متوقع». وملف بايظ مبقاش ممكن يعلّق شاشة فك التشفير. بياناتك الحالية مش بتتلمس في أي حالة من دول.

*Technical*
- `store/backup.ts`: a stricter encrypted-payload check (whole-byte hex, integer `iterations` ≤ 10 000 000). In
  `openBackup`, migration, a structure check (`hasStateShape`) and the preview's net worth are all guarded, and any
  failure becomes `INVALID_FILE`. `WRONG_PASSWORD` message updated in `utils/errorMessages.ts`.
- Tests 441 → 447: "restore safety (FIN-009)" covers a wrong or missing password, corrupted or truncated files, broken
  data inside a valid envelope, a newer schema, and plain vs encrypted mix-ups. Each case asserts the exact Arabic
  message and that the (frozen) current state is unchanged.
- Repo hygiene: the local real-data backup under `.local/` was deleted. Git history has no backup or seed files.

---

## 1.2.0 · data v8 · released 2026-11-08 (OTA)

Phases B–D: currency engine, ledger, account-backed funds (branch `currency-v8`, merged into `main`).

> Shipped as an `eas update` to the 1.2.0 build. One v7 → v8 migration (eight sub-steps) runs on the first launch after
> the update; a copy of your data is kept first (`@wealth_finance_state_backup_v7`).

**ملخص بالمصري (B + C + D)**

*العملات والأسعار (B)*
- تقدر تختار **عملة العرض** (جنيه / ريال / دولار) من الإعدادات: صافي الثروة والأصول وملخص الشهر والمراجعة بتظهر بيها، ومفيش مبلغ متخزّن بيتغيّر. و**عملة الخطة الشهرية** اللي أي خطة جديدة بتبدأ بيها.
- كل معاملة وكل حركة بتفتكر سعر الصرف بتاع لحظتها، فتغيير السعر مبيغيّرش الماضي. وتكلفة الذهب بتتسجّل بالعملة اللي دفعت بيها.
- المبالغ بتتقرّب لكسور العملة (قرشين) عند الحفظ والجمع، فالصفوف دايماً بتجمع الإجمالي بالظبط. أي رقم قديم اتحرّك بأقل من نص قرش للصف.

*التحويلات والرسوم (C)*
- **تحويل** عادي بين حسابين بنفس العملة، و**تحويل عملة** بين عملتين: بتكتب **المبلغ المستلم** اللي وصلك فعلاً (التطبيق مش بيحسبه)، وبيظهر **سعر الصرف الفعلي**، وسعر السوق كاقتراح بزرار، وتنبيه لو السعر بعيد أكتر من ٥٪.
- **رسوم** اختيارية على التحويل: بتتخصم من الحساب اللي تختاره وبتتحسب **مصروف** في بند «رسوم» (في ملخص الشهر والتحليلات والخطة والمراجعة). تعديل التحويل أو مسحه بيرجّع الطرفين والرسوم مع بعض.
- تحويل العملة المتكرر دايماً **بتأكيد**.

*الصناديق (D)*
- فلوس الصندوق بقت **محجوزة من حساب بعينه** وبعملته (١٠٠٠ ريال محجوزة بتفضل ١٠٠٠ ريال مهما اتغيّر السعر). التطبيق بيختار الحساب لوحده وبيكتبلك مين، وتقدر تغيّره قبل الحفظ. مينفعش تحجز أكتر من **المتاح**.
- أي مصروف أو سحب أو تحويل أو شراء ذهب أو حذف دخل أو تعديل رصيد هيلمس فلوس محجوزة **بيفتح شاشة «محتاج تغطية»** بدل ما يعدّي أو يطلّع خطأ: بتختار الصناديق اللي هترجّع الفلوس، وتأكّد، فيتسجّل كله مع بعض. إلغاء ميغيّرش حاجة. والحساب مش هيبقى بالسالب من غير تأكيدك.
- التحويل بياخد معاه الفلوس المحجوزة اللي زيادة عن المتاح (بنفس النسبة وتقدر تعدّلها)، وتحويل العملة بيحوّلها بنفس سعره بعد تأكيدك. المعاملات التلقائية اللي هتلمس فلوس محجوزة مبتتسجّلش لوحدها: بتفضل مستحقة وعليها «محتاج تغطية».
- **نقل لصندوق** بين صندوقين، و**رجّع للصناديق** بعد ما تمسح مصروف كان مغطّى بفلوسهم، و**حدّد الحساب** لأي فلوس قديمة ماعرفش أحطها على حساب لوحدي.
- *بياناتك الحقيقية:* مفيش عندك حركات صناديق ولا تحويلات ولا متكررة، فمفيش حاجة اتحرّكت غير فروق التقريب وإضافة بند «رسوم».

**For users**
- **عملة العرض** (الإعدادات): الإجماليات (صافي الثروة، الأصول، ملخص الشهر، المراجعة، المعاملات) بتظهر بالعملة اللي تختارها (جنيه / ريال / دولار). بتغيّر العرض بس: مفيش مبلغ متخزّن بيتغيّر، وبالجنيه كل الأرقام زي ما هي.
- **عملة الخطة الشهرية** (الإعدادات): العملة اللي بتبدأ بيها أي خطة جديدة (كانت ريال ثابتة).
- **التحليلات**: زرار العملة بيعرض كل العملات اللي عندك، وبيبدأ بعملة العرض (اختيارك هناك مش بيتحفظ).
- **تكلفة الذهب والأصول** بتتسجّل بالعملة اللي دفعت بيها (شراء بـ 4,000 ريال يفضل 4,000 ريال)، وبتتعرض بالجنيه بسعر يوم الشراء؛ مفيش فرق في اللي كنت مسجّله بالجنيه.
- المبالغ بتتقرّب لكسور العملة (قرشين) عند الحفظ والجمع، فالصفوف دايماً بتجمع الإجمالي بالظبط. أي رقم قديم اتحرّك بأقل من نص قرش لكل صف.

**Phase D — account-backed funds (same branch, data v8 step 8)**

*Technical*
- `fundMovements` → `reservationMovements` (`{ fundId, accountId, amount (account currency), kind, groupId?, sourceTransactionId? }`) + `unresolvedMovements` (migration quarantine); tombstone entities `reservationMovement` / `unresolvedMovement`; `Account.allowNegative?`. `updateFundMovement` / `deleteFundMovement` removed.
- Migration sub-step 8 `reservations` (idempotent, fail-closed: INV-5 + every fund total per currency equal to v7's). `LATEST_V8_STEP = 8`.
- Read models: `reservation`, `accountReserved`, `accountAvailable`, `fundMovementRows`, `unresolvedByCurrency`; unassigned per currency = Σ available − Σ unresolved (counted once; INV-8: reserved + unresolved + unassigned = cash); v7's implicit FX removed.
- `store/cover.ts` + `store/invariants.ts`: INV-5; `OpOptions` / `NeedsCoverError` / `settle` gate on every balance-reducing operation; `followPreview`, follow / reversal of transfers and exchanges (own recorded rate), `planReserve` / `planRelease` (shared by operations and sheets), `coversOf`; operations `reallocate`, `reReserveCovers`, `resolveUnresolved`; `processDue` guard + `blockedDue`; account currency lock / archive / delete with reservations.
- `utils/runActionCore.ts` + `coverRequests.ts` + `NeedsCoverGate`: a `NeedsCoverError` is never an error message. UI: `CoverRequestSheet`, `ResolveSheet`, account choosers in `MoveMoneySheet` / `AssignSheet` / `PaySinkingSheet`, transfer notice and Q4 offer in `TransactionSheet`, "محتاج تغطية" on the Due screen, Next Best Actions `needsCover` / `resolve` (the old `cover` action and `CoverSheet` / `planCover` removed).
- Tests 390 → 441, incl. the fuzz over every write path (strict accounts, overdraft never agreed, local seed). Browser check on a copy of the real backup: reserve with the chosen account, a covered expense, a transfer whose reservations follow, an exchange conversion, the resolver and the re-reserve offer.

**Phase C — transfers, exchanges and fees (same branch, data v8 step 7)**

*For users*
- **تحويل** بين حسابين بنفس العملة بيفضل تحويل عادي. بين عملتين بقى **تحويل عملة**: بتكتب **المبلغ المستلم** اللي وصلك فعلاً (التطبيق مش بيحسبه لوحده)، وبيظهر **سعر الصرف الفعلي**، وسعر السوق كاقتراح بزرار، وتنبيه خفيف لو السعر بعيد أكتر من ٥٪.
- **رسوم** اختيارية على التحويل أو تحويل العملة، من الحساب المرسل أو المستلم. الرسوم **مصروف** في بند جديد «رسوم»: في ملخص الشهر والتحليلات والمراجعة والخطة (تقدر تعمل لها بند)، وبتظهر في إدخال التحويل هتفضل كام في بند «رسوم».
- تعديل تحويل العملة أو حذفه بيرجّع الطرفين والرسوم مع بعض، وفتح «رسوم» من التحليلات بيفتح التحويل نفسه.
- تحويل العملة المتكرر **بتأكيد** دايماً، بمبلغ مستلم تكتبه.
- بيانات v7 القديمة: كل التحويلات بين عملتين بقت تحويل عملة بنفس المبالغ المسجلة، وكل الأرصدة زي ما هي. (تحويل قديم بنفس العملة ومبلغين مختلفين اتحوّل لتحويل + رسوم أو «تسوية»؛ مفيش في بياناتك.)

*Technical*
- `Transaction` = `income | expense | transfer | exchange | asset_purchase`; `transfer` (same currency) has `amount` + `fees[]`, `exchange` has `sentAmount` / `receivedAmount` + `fees[]` (no stored rate, no `toAmount`); `Fee { accountId, amount, categoryId? }`; `RecurringKind` gains `exchange`. Errors `TRANSFER_CURRENCY_MISMATCH`, `EXCHANGE_SAME_CURRENCY`, `FEE_ACCOUNT_INVALID`; ops `addExchange` (+ `addTransfer` same-currency only), validation and per-leg rounding in `operations.ts`; `accountNetFlow` includes sent / received / fees.
- Fees are read as virtual expense rows (`feeExpenses`, `incomeExpenseRows`) in `selectors`, `planning`, `review`, `analytics` (drill-down maps them to the parent record); `feeSpendImpact`; `feeCategoryId`; default category "رسوم" (`cat-essentials-fees`).
- Migration sub-step 7 `ledger` (idempotent; see TECHNICAL §8). `LATEST_V8_STEP = 7`.
- UI: `ExchangeFields`, `FeeFields`, `exchangeUi.ts` (implied rate, 5% warning), `TransactionSheet` / `RuleSheet` / `ConfirmOccurrenceSheet` / `TransactionRow`; the "تحويل" filter covers exchanges.
- Tests 362 → 390. Browser check on a real backup copy (network blocked): same-currency transfer with a fee, SAR → EGP exchange with a fee, edit, delete — balances, Analytics fees and the رسوم plan line agreed each time; the Analytics drill-down opened the parent record. Dry run on the real backup: unchanged (no transfers), only the رسوم category added.

**Technical (Phase B)**
- Data v8. `CURRENT_VERSION = 8`; v7 → v8 is `applyV8Steps` (`store/migrateV8.ts`): six ordered, idempotent sub-steps (countries, rates, currencies, rounding, holdings, preferences) recorded in `settings.v8Step`; v0 → v7 frozen in `migrateToV7`. A payload stored at version 8 by an earlier build is completed on hydration (`normalize` hook of `createPersistOptions`), after a copy to `@wealth_finance_state_backup_v8_before_step_{N}`.
- Currency engine: USD-based `RateTable`, `convert` A → USD → B, content-hashed immutable `RateSnapshot`s in `state.rateSnapshots`; transactions, fund movements and net worth snapshots carry `rateSnapshotId` (replacing `rateToEGP` / `ratesSnapshot`); holdings carry `purchaseCost: Money` + `purchaseRateSnapshotId`; `projectAmount` for past amounts (dangling id throws).
- Currencies and countries are data (`constants/currencyRegistry.ts`, `constants/countries.ts`, `settings.enabledCurrencies`); `location` → ISO `country`; liabilities have a country.
- Rounding at every write (`money()`) and aggregation boundary (`roundIn / sumIn / addIn`, integer minor units) — INV-7.
- Selectors take a target currency (default `settings.reportingCurrency`) and drop the `EGP` suffix: `netWorth, liquidTotal, holdingsTotal, liabilitiesTotal, totalAssets, accountValue, holdingValue, holdingCost, holdingPnl, netWorthBreakdown / ByCountry / Figures / AsOf, goldTotals, transactionNet, monthSummary (income, expense), monthFlows (income, expense, savedToFunds, invested), groupTransactionsByDay (net)`; `monthReview`, `netWorthChange`, `moneyMap`, `runway`, `netWorthSeries` follow. Stored net worth snapshots stay in EGP and are projected through their own snapshot. Funds / unassigned stay EGP until Phase D. New op `setCurrencyPreferences`; `DEFAULT_PLAN_CURRENCY` removed.
- Frozen v7 code kept as a test oracle (`store/legacy/*`, `tests/legacy/*`). Tests: 285 → 362. Dry run on a real backup through the frozen oracle and the live code: native balances, unassigned per currency and holdings cost identical; every other difference is rounding, within half a minor unit per contributing row.

---

## Earlier in Unreleased (2026-11-07) — 1.2.0 · data v7 · JS only (`eas update`) · Fail-closed hydration

> No native module, no native config, no data-model or migration change; `app.json` `version` not bumped. Safe to
> ship with the 1.2.0 build or later as an `eas update`.

**For users**
- If the stored data can't be opened (unreadable file, data saved by a newer version of the app, or a failed data
  upgrade), the app no longer replaces it with demo data. It shows **مش قادرين نفتح بياناتك** with two buttons:
  **صدّر البيانات الخام** (saves the stored data exactly as it is) and **حاول تاني**. Nothing is written or
  deleted in the meantime.
- Housekeeping: backups exported from the app (`wealth-backup-*.json`, `*.backup.json`) are git-ignored.

**Technical**
- Bug fixed: a throwing `migrate` ended in zustand's `.catch`; the old `onRehydrateStorage` callback ignored the
  error and called `setState`, which persists immediately, so the in-memory seed was written over the real data at
  launch (labelled with the current version). A stored version newer than `CURRENT_VERSION` was also passed to
  `migratePersistedState`, which applies no step to it.
- New `store/hydration.ts` (pure): `createPersistOptions` (shared by the store and the tests), `guardedMigrate`
  (refuses `version > supported` before anything runs; wraps errors as `MigrationFailedError`),
  `normalizeStoredPayload` (refuses non-JSON, non-objects, missing `state` / integer `version`; wraps the bare
  pre-Zustand shape as version 0), `createWriteGuard` (blocks all writes to the main key after a failure),
  `classifyHydrationError`.
- `useFinanceStore.ts`: `deviceStorage` (replaces `legacyAwareStorage`), `useHydrationFailure` (non-persisted),
  `readRawStoredData`, `retryHydration`; `hasHydrated` stays `false` on failure.
- New `components/HydrationErrorGate.tsx` (Modal in `app/_layout.tsx`; export file
  `wealth-raw-YYYY-MM-DD.backup.json`).
- Tests: 11 new (285 total) running the real zustand `persist` against a fake storage: throwing migration → no
  writes and the payload byte-for-byte; newer version → refused, `migrate` not called, no writes (including no
  pre-migration copy); unreadable payloads (5 shapes); failing read; writes blocked after the failure however often
  `setState` is called; good older payload and bare pre-Zustand payload still migrate; current-version and fresh
  installs load and keep saving; retry (still broken → untouched; fixed → migrated and saved); classification and
  normalization; the guard itself.
- Verified in a browser (web, 390 px): corrupted JSON and a version-99 payload each show the screen with
  `localStorage` unchanged, retry while broken keeps it, the exported file is identical to the stored text, and an
  empty storage still opens the app.

---

## Unreleased (2026-10-27) — 1.2.0 · data v7 · **needs a new build** · App name, icon and splash

> Part of the same unbuilt 1.2.0 (`app.json` `version` **not** bumped). Name, icon and splash are native config,
> so they only show in the 1.2.0 build, never via `eas update`. `slug`, `android.package`, the iOS bundle id,
> the EAS `projectId`, `owner` and `scheme` are unchanged, so it still installs over the current app and keeps
> its OTA channel. No data, migration, backup or calculation change.

**For users**
- The app is called **حصّالة** on the phone. New icon: a minimal emerald piggy bank with a gold coin dropping in
  (readable at 48 px), on the app's dark ground. Android 13 themed icons get a single-color version. The splash
  screen is dark with the same mark (light and dark mode alike). The template images are gone.
- The lock screen, the Face ID message, the biometric prompt and the invalid-backup message now say حصّالة.
- Analytics, narrow screens: each row of the "where the money went" list now has an icon in its bar segment's
  color (it was a neutral / green tile).

**Technical**
- `app.json`: `expo.name` → `حصّالة`; splash `imageWidth` 300; Face ID permission text. Unchanged identifiers:
  `slug`, `android.package`, `ios.bundleIdentifier`, `extra.eas.projectId`, `owner`, `scheme`, plus the
  AsyncStorage keys, the backup `app: 'wealth'` marker and the `wealth-backup-…json` file name (data
  identifiers, tested).
- `assets/brand/mark.svg` (single source of the shape) + `scripts/brand.mjs` + `npm run brand` (dev dependency
  `sharp`): renders `icon.png`, `android-icon-foreground.png`, `android-icon-monochrome.png`, `splash-icon.png`,
  `favicon.png` into `assets/images/`; fails when the mark leaves the adaptive-icon safe zone; optional preview
  directory argument. `android-icon-background.png` deleted (the background is the flat `#0A1014`).
- `ListRow` gained `iconColor?: ColorToken`; `SankeyChart`'s `StackedFlow` passes `FLOW_COLOR[node.group]`.
- Strings: `AppLockGate`, `utils/appLock.ts`, `utils/errorMessages.ts`.

---

## Unreleased (2026-10-27) — 1.2.0 · data v7 · **needs a new build** · Dark Glassy Wealth (whole app)

> Part of the same unbuilt 1.2.0 (`app.json` `version` **not** bumped). It adds one more native module,
> `expo-blur` (iOS frosted glass), to the 1.2.0 build; `react-native-svg` and `expo-linear-gradient` were already
> in. No data, migration, backup or calculation change.

**For users**
- The whole app is now dark: midnight charcoal with emerald undertones, translucent frosted-glass cards, soft
  hairlines, a quiet emerald glow at the top of every screen, readable numbers, gold only for gold. Home's
  **تقدر تصرف بأمان** card is the emerald-glass hero. Every screen, sheet, form, picker, chip, empty state,
  backup / restore and the lock screen is dark; there is no theme switcher.
- A floating glass tab bar (five tabs). Text on emerald buttons and filled chips is now dark (white on emerald
  fails contrast); red is only for genuine problems.
- Analytics: glass cards around every chart, chart colours from the dark palette (Sankey, bars, lines, donut),
  readable axes and legends.
- Keyboards, date pickers and the status bar match (dark keyboard, dark calendar, light status-bar icons).

**Technical**
- `constants/theme.ts`: `palette.dark` replaces the light palette; **all old token names are kept** (so no screen
  code changed to get the base look) and new ones added: `backgroundElevated`, `surfaceElevated`, `glassSubtle` /
  `glass` / `glassStrong` / `glassBorder` / `glassHighlight`, `emeraldGlow`, `divider`, `primary` /
  `primaryPressed` / `primarySoft`, `success`, `chartSky` / `chartViolet` / `chartRose`; `onPrimary` is now
  `#06231A`. Contrast is covered by a test (4 tests: text ≥ 4.5:1 on every ground, `onPrimary` ≥ 7:1, coloured
  text on soft grounds, chart colours ≥ 3:1). 274 tests.
- New `components/ui/GlassSurface.tsx` (subtle / regular / strong / hero; blur on iOS only, translucent fallback
  elsewhere) and `AppBackground.tsx`; `Card` is built on `GlassSurface`; `Screen` / `FormSheet` / the lock
  screen draw the backdrop; `Segment` active state, `Switch` thumbs, sticky Analytics controls restyled.
- `app/_layout.tsx`: `DarkTheme` from tokens, Stack `screenOptions` (dark header, `contentStyle`), `StatusBar` light;
  `app/(tabs)/_layout.tsx`: in-layout floating glass bar (`tabBarBackground`); `app.json`: `userInterfaceStyle`
  `dark`, splash and Android adaptive-icon background `#0A1014` (adaptive `backgroundImage` removed).
- Inputs: `keyboardAppearance="dark"`, `placeholderTextColor` / `selectionColor` / `cursorColor`; date picker
  `themeVariant="dark"` + emerald accent, web date input `colorScheme: dark`, no web focus ring on the amount field.
- Analytics: `FLOW_COLOR` and the bar / line / stack colours moved to the dark palette; `ChartCard` wraps each chart.
- `expo-blur` installed (`npx expo install expo-blur`). `expo-navigation-bar` was **not** installed: with
  edge-to-edge the bar is transparent and the dark theme makes its buttons light. `npx expo install --fix` reports
  everything up to date and `expo-doctor` passes 21/21.
- Checked on web at 320 / 390 / 414 px with real data (Home, Transactions, Plan, Analytics, Funds, Assets, Settings,
  Recurring, Due, Categories, Review, the transaction sheet): no overflow, no console warnings. **Not validated on
  a device or in Expo Go.**

---

## Unreleased (2026-10-27) — 1.2.0 · data v7 · **needs a new build** · Analytics tab ("التحليلات")

> **A new build is required** (`eas build`), then `eas update` as usual: it adds two native modules,
> `react-native-svg` and `expo-linear-gradient` (the peers of the charts library), and bumps `app.json`
> `version` to 1.2.0 (runtime = app version, so 1.1.0 builds won't receive it). Runs in Expo Go
> SDK 57. Data version stays 7: the snapshot additions are optional fields, no migration.

**For users**
- New tab **التحليلات** between الخطة and الصناديق. **الأصول** is no longer a tab (five tabs: الرئيسية · المعاملات ·
  الخطة · التحليلات · الصناديق): it opens from the net worth card on Home and from a new "الأصول" row in
  Settings, with every feature it had (accounts, gold, holdings, add button, sheets). Sticky controls: period (الشهر ده / 3 شهور / 6 شهور / السنة / من بداية التتبع / مخصص),
  display currency (ج.م / ر.س) and "اشمل المصاريف اللي لمرة واحدة".
- **فلوسك راحت فين:** a Sankey from income (راتب / فري لانس / دخل تاني, "من رصيدك" when you spent more
  than you earned) to أساسيات / رفاهيات / عطاء / صناديق / ذهب / فايض and then each bucket's top 5
  categories. Tap a node to see its transactions (a new list screen; rows open for editing). On narrow
  screens it becomes a stacked bar and a list.
- **الاتجاه الشهري** (income vs spending bars, net line, savings rate per month), **المصروف على إيه** (donut
  and ranked categories with ↑ / ↓ against the previous equal period), **صافي الثروة عبر الوقت** (cash / gold /
  currencies by month, الكل / مصر / السعودية, estimated months marked or hidden), **خريطة فلوسك** (liquid by
  currency, by country, gold by karat with P&L), **فلوسك تكفي لحد إمتى** (months of runway, per currency too),
  **الصناديق** (progress, cash by currency, projected finish date at the last 3 months' pace) and up to 5
  **ملاحظات** with a tap-through each.
- History is shown as it was recorded: a SAR expense stays exact, and changing exchange rates doesn't change
  past months. Gold purchases appear as "ذهب", never as spending. Presets never reach before the tracking
  start; a custom period that starts earlier does.
- "محتاج شهر بيانات على الأقل" where there isn't enough history yet.

**Technical**
- Dependencies (`npx expo install`): `react-native-svg` 15.15.4, `react-native-gifted-charts` 1.4.81,
  `expo-linear-gradient` ~57.0.2; `d3-sankey` 0.12.3 (+ `@types/d3-sankey`) for layout math only.
- `store/analytics.ts` (pure, no React Native): `resolvePeriod` / `previousPeriod` / `monthsInPeriod`,
  `periodTotals`, `spendingFlow` (balanced by construction), `monthlyTrend`, `spendingBreakdown`,
  `netWorthSeries`, `moneyMap`, `runway`, `fundsProjection`, `insights`, `drillTransactions` +
  `drillParams` / `parseDrillParams` / `describeFilter`, `hasAnalyticsData`. Amounts use
  `transactionAmountIn` / `movementAmountIn` (history as recorded); current valuations use today's rates.
- Net worth snapshots now also keep `breakdown` (cash / gold / currencies per location, liabilities) and
  `ratesSnapshot`; `syncedSnapshots` rewrites the current month once and works older **estimated** snapshots
  out again with them; `netWorthBreakdown` added, `NetWorthFigures.breakdown`.
- UI: `app/(tabs)/analytics.tsx`, `app/period-transactions.tsx` (+ root Stack screen), `components/analytics/*`
  (`analyticsUi.ts` pure helpers, `sankeyLayout.ts`, `SankeyChart` with overlay `Pressable`s because SVG
  press handlers don't work on web, gifted-charts sections with plain-view line points to avoid a web dev
  warning), `Screen` gained `scrollRef`, tab icon `chart.bar` → `bar-chart`, `CATEGORY_IDS.salary / freelance`.
- Tests: 270 (51 new: selectors for every section — periods, previous period, filters, both toggles,
  Sankey balance and drill totals, trend, breakdown, net worth series, money map, runway, fund projections,
  every insight trigger and the limit of 5 — snapshot breakdowns, and the UI helpers / Sankey layout).
- Checked on web at 390 px and 320 px (fallback) with real data: no console warnings; Android bundle exports.
  `expo-doctor` still flags only the existing patch-version mismatches of other Expo packages.

---

## Unreleased (2026-10-27) — 1.1.0 · data v7 (OTA update) · Amounts keep their own currency

> JS-only (ships with `eas update` to 1.1.0 builds). One additive optional field
> (`FundMovement.currency`), no migration, data version stays 7; older backups restore unchanged.

**For users**
- Money in a currency no longer drifts with the exchange rate. 1000 SAR stays 1000 SAR; only its
  value in another currency (the EGP figure, net worth, an EGP fund) follows today's rate.
- "فلوس بدون وظيفة" (Home and the Funds tab) is now shown per currency, each in its own currency
  (ج.م / ر.س), with "الإجمالي بالجنيه" at today's rate underneath.
- Adding to a fund ("إضافة") and "وزّع أموالك" let you choose the currency of the money (جنيه / ريال /
  دولار). Adding defaults to the fund's currency. A SAR allocation to an EGP fund stays the same
  SAR amount while the fund's value follows the rate, and the SAR you have left doesn't change.
  You can't allocate more of a currency than exists, however much of another you have.
- Withdrawing ("سحب") works in the currencies the fund actually holds; "غطّي الفرق" covers a
  shortfall in a currency with funds' cash in that same currency (a currency picker appears when
  several are short); paying a periodic bill ("اتدفعت") uses cash in the payment's currency first.
- The fund screen shows each movement in its own currency (with the fund-currency value under it)
  and a "بالعملات" line when the fund holds cash in more than one currency. A currency holding in
  Assets now shows its quantity (e.g. ر.س 1,000) with its EGP value beside it.
- Everything saved before this update behaves exactly as before: funds paid from another currency's
  money are covered by whichever money is available, at today's rate, so no shortfall appears out of
  nowhere and the totals don't change.

**Technical**
- `FundMovement.currency?`: the currency of `amount`; missing = the fund's currency, covered by any
  currency's money (all old data, and `editFund`'s adjustments). `ratesSnapshot` stays for history.
- Audit of native → EGP → native round trips: `accountBalance` / `liquidByCurrency` were already
  summed natively (no change; now pinned by a test). Removed round trips: `fundLinkedValue`
  (currency holdings are their quantity in their own currency), the fund-edit and cover logic
  (`fundAllocated` summed movements as if all in the fund currency), `PaySinkingSheet` default
  amount, `TransactionSheet` default received amount, `PlanEditorSheet` currency switch and
  `AddLineSheet` conversion (all now `convertCurrency`, identity for the same currency).
- Selectors: `fundCashByCurrency`, `fundAllocatedIn`, `movementCurrency`, `movementValueInFund`,
  `unassignedByCurrency` / `unassignedSummary` (`unassignedEGP` = its total, so old totals are
  identical), `withdrawalPlan`, `suggestAllocationIn`; `fundAllocated` converts each currency's
  cash to the fund currency at today's rate; `movementAmountIn` (history) uses the movement's
  currency; `planCover(fundIds, only?)` / `defaultCoverFundId(currency?)` work per short currency;
  `FundAmount.currency?`.
- Operations: `allocateToFund` / `withdrawFromFund` take an optional currency; `allocateMany` fails
  when the new movements would increase the per-currency shortfall; `withdrawMany` validates per
  fund and currency; `paySinkingFund` and `editFund` decreases use `withdrawalPlan`.
- Next Best Action rules 2 and 9 use per-currency shortfalls / surpluses and quote the amount in
  its own currency (EGP total when several). Monthly review: new `surplusEGP`.
- UI: `UnassignedPanel` (rows per currency + EGP total), `MoveMoneySheet` / `AssignSheet` /
  `CoverSheet` currency Segment, `FundSheet` per-currency hint, fund detail movements,
  `CURRENCY_NAMES_AR`. Existing tokens and components only.
- Tests: 219 (12 new: balances stay native, SAR allocation to an EGP fund, old movements
  unchanged incl. mixed data, per-currency withdrawals / cover / sinking payment / fund edit, Home
  quotes, suggestion, plan history).

---

## Unreleased (2026-10-11) — 1.1.0 · data v7 (OTA update) · Live gold and exchange-rate prices

> JS-only (ships with `eas update` to 1.1.0 builds): `fetch` only, no new native module, no
> `app.json` change. Additive optional settings, no migration, data version stays 7.

**For users**
- Exchange rates (SAR, USD) and gold prices can now update on their own when you open the app
  (at most every 6 hours). **If you already use the app, nothing changes until you choose
  "تلقائي" in Settings ← السوق:** your typed prices stay, and the same goes for a restored
  backup. Only a brand-new install starts on "تلقائي". Manual prices are never changed by the
  app.
- Settings ← السوق shows SAR→EGP, USD→EGP, gold 24k / 21k per gram, the source and "آخر تحديث
  منذ …", with a "تحديث الأسعار الآن" button.
- "فرق السوق المحلي %": gold is calculated from the world price, so add or subtract a percentage
  until it matches what local shops charge. Workmanship is not included.
- No internet or a service down: the last saved prices stay, a short message says why, nothing
  blocks or crashes.
- The "حدّث الأسعار" step on Home no longer shows when prices were fetched in the last 24 hours.
- Past transactions, plan progress and past months do not change when prices update.

**Technical**
- New `utils/prices/calc.ts` (pure math + response validation with sanity ranges) and
  `utils/prices/fetchPrices.ts` (`fetchLivePrices`: 10 s timeout per request, open.er-api.com →
  exchangerate.fun fallback, gold-api.com XAU in parallel, never throws; `shouldAutoFetch`,
  `pricesFetchedRecently`, `priceSourceOf`).
- Settings (optional): `priceSource`, `localPremiumPct`, `lastPriceFetchAt`,
  `lastPriceFetchError`, `fxSource`, plus `lastGoldUsdPerOunce` (not in the brief: kept so a
  premium change re-prices gold without another request).
- Default mode: missing `priceSource` = manual; `ensurePriceSource` sets `'auto'` at hydration
  only when the device had no saved data (fresh install).
- Operations `applyLivePrices` (no-op in manual mode; partial success keeps what failed) and
  `setPricePreferences`; store action `refreshPrices({ force? })`; `components/PriceRunner.tsx`
  (hydration + foreground).
- Settings market section: Segment, read-only rows, status / error lines, attribution link when
  `fxSource === 'open.er-api'`, premium input (`parsePremiumPct` accepts a minus sign).
- `nextActions` rule 10 skips when `pricesFetchedRecently`. `timeAgoPhrase` in formatters.
- Tests: 207 (auto only on a fresh install / manual for data that already has prices, calculations, validation, fallback, timeout, throttle, manual never overwritten,
  historical plan amounts unchanged after an auto update).

---

## Unreleased (2026-10-11) — 1.1.0 · data v7 (OTA update) · Currency conversion fix

> JS-only (ships with `eas update` to 1.1.0 builds). Additive optional fields, no migration, data
> version stays 7; older backups restore unchanged.

**For users**
- An expense in the plan's own currency always counts as exactly what you paid. Before, a 40 SAR
  expense in a SAR plan could show as 38.57 after you updated the SAR rate.
- Changing the exchange rates in Settings no longer changes past months: plan progress, "تقدر
  تصرف بأمان", the plan suggestion, the monthly review and "اتحوّش للصناديق" keep their numbers.
  Balances, gold and net worth still follow today's rates, as they should.
- Expenses and fund allocations in a *different* currency than the plan, recorded before this
  update, are still converted with today's rate (the rate of their day wasn't saved). Everything
  recorded from now on keeps its own rate.

**Technical**
- New optional `ratesSnapshot { SAR_EGP, USD_EGP }` on transactions (income / expense /
  transfer / asset_purchase, incl. recurring occurrences) and fund movements, set at creation;
  kept on edit and retaken with `rateToEGP` only when a transaction's currency changes.
- `utils/currency.ts`: `convertCurrency` (identity for the same currency), `snapshotRates`,
  `historicalAmountIn`. Selectors: `transactionAmountIn` (`planning.amountInCurrency` is now
  this; it needs the transaction's `currency`), `movementAmountIn`.
- Audit (full table in TECHNICAL "Conversion rules"):
  - Fixed via `transactionAmountIn`: `spendByCategory` → `planProgress`, `safeToSpend`,
    `safeToSpendToday`, `overspentLines`; `planSuggestion` history (expenses and income).
  - Fixed via `movementAmountIn`: `planProgress` contributions, monthly review funds,
    `monthFlows.savedToFundsEGP`.
  - `paySinkingFund`: the withdrawal uses the expense's own rates; exact (no multiply/divide)
    when the account and the fund share a currency.
  - Same-currency identity only (still today's rates, these are amounts not recorded yet):
    `spendImpact`, `recurringMonthly` (monthly equivalents and expected income),
    `suggestedContributions`, `emptyPlan`, default transfer / occurrence `toAmount`.
  - Unchanged on purpose: EGP cash-flow figures (`monthSummary`, review categories — already
    `amount × rateToEGP`), fund-currency figures (`fundAllocated`, `fundStatus`), and current
    valuations (`accountBalanceEGP`, `holdingValueEGP`, `fundLinkedValue`, `netWorthEGP`,
    `unassignedEGP`, `suggestAllocation`, `planCover`).
- Tests: 190 (the old test that expected 100 SAR to read 104 SAR was replaced).

---

## Unreleased (2026-10-06) — 1.1.0 · data v7 (OTA update) · Next Best Action, net worth change, Monthly Review

> JS-only (ships with `eas update` to 1.1.0 builds): no new or upgraded native module, no
> `app.json` change. Persisted data moves v6 → v7 (raw v6 payload saved first, as for every
> migration); backups are now written as schema 7, and v0–v6 backups still restore.

**For users**
- Home's "أهم حاجة دلوقتي" now lists every useful next step in order (due items, spent fund
  money, overspent budget lines, last month's review, this month's plan, emergency fund, a
  periodic bill due within two weeks, a fund behind this month, money without a job, prices
  older than a week, a backup older than a week). The top one is a card; the rest open under
  "كمان X حاجات". "بعدين" hides a step for 24 hours (not for due items or spent fund money).
- The separate backup reminder card is gone; it is now one of those steps.
- "هذا الشهر" on Home shows income, spending, what went into funds and what was invested.
- "صافي الثروة" shows how much it changed since last month (amount and %, green up / red down).
- New **مراجعة الشهر** screen: summary with savings rate and net worth change, plan vs actual,
  top 5 spending categories plus one-time expenses, funds, and the next step (suggest or copy
  next month's plan, distribute leftover money). "خلّصت المراجعة" marks the month done. Opened
  from Home (a card in the first 7 days of the month, or the action) and from past months in
  the Plan tab.
- "Add to fund" steps open the fund with its allocate sheet already open.
- Settings: the opening-data row no longer names specific months.

**Technical**
- Model v7 (`store/types.ts`): `netWorthSnapshots` (`nw-YYYY-MM`, `estimated?`),
  `actionDismissals` (id = action id, `until`), `monthlyReviews` (`review-YYYY-MM`); all synced
  (`updatedAt`, new `SyncEntity` values, included in `replaceAllData` / backups / `dataOf`).
- `migrateV6toV7`: adds the collections and backfills estimated snapshots for past months since
  `trackingStartDate` (≤ 36) via the new `netWorthAsOf`; idempotent. `FinanceStateV6` type added.
- New pure modules: `store/nextActions.ts` (11 rules, `allActions` / `nextActions`,
  `isSnoozed`, `pendingReviewMonth`, `NON_DISMISSIBLE_ACTION_IDS`, `SNOOZE_MS`; backup helpers
  moved here from the deleted `components/dashboard/BackupReminder.tsx`), `store/snapshots.ts`
  (`syncedSnapshots`, `missingPastSnapshots`, `netWorthChange`, `monthNetWorthChange`),
  `store/review.ts` (`monthReview`).
- Selectors: `netWorthFigures`, `netWorthAsOf`, `monthFlows`, `fundMonthShortfall` (`fundStatus`
  refactored onto a shared month-pace helper, same results).
- Operations / store actions: `recordNetWorthSnapshots` (no-op when unchanged),
  `dismissAction` (new error `ACTION_NOT_DISMISSIBLE`), `completeMonthlyReview`.
- `components/SnapshotRunner.tsx` (root): records on hydration, foreground and 1.5 s after
  changes to accounts / transactions / holdings / liabilities / settings.
- UI: `NextActionsCard`, `app/review.tsx` (stack "مراجعة {month}"), Plan tab review row,
  `fund/[id]?allocate=1`, NetWorthCard change line, MonthlySnapshot Home variant (2×2 cells).
  `InsightCard` gained optional `title` and `dismissLabel` / `onDismiss` (existing tokens only).
  `homeInsights.nextBestAction` removed; `dueCountPhrase` / `withinDaysPhrase` moved to
  `utils/formatters.ts` and `daysBetween` to `utils/dates.ts` (re-exported). New
  `formatPercent`, `daysAgoPhrase`, `moreThingsPhrase`.
- Tests: 184 (rules on/off, ordering, snooze, non-dismissible, snapshots upsert/backfill, net
  worth change, review numbers, migration v6 → v7).
- Rolling back to an older update after this one runs: the v6 code keeps working on v7 data
  (newer version, no migration runs) but drops the v7 collections on its next save.

---

## Unreleased (2026-10-05) — 1.1.0 · data v6 (OTA update) · Expo Go crash fix

> JS-only (ships with `eas update` to 1.1.0 builds). No native, schema or data change.

**For users**
- The app no longer crashes on start in Expo Go on Android. There, "تنبيهات المستحقات" is disabled
  with "متاحة في التطبيق المثبت بس، مش في Expo Go"; the installed app keeps reminders as before.

**Technical**
- `utils/notifications.ts`: no module-level `expo-notifications` import; lazy `import()` on first
  use, skipped in Expo Go (`ExecutionEnvironment.StoreClient`); new `notificationsAvailable()`
  (also on web, false); public API unchanged (`remindersSupported` kept).
- Require cycle selectors ↔ planning removed: `daysInMonth` / `daysLeftInMonth` moved to the new
  `store/shared.ts` (planning re-exports them).

---

## Unreleased (2026-10-05) — 1.1.0 · data v6 (OTA update) · Calm Wealth redesign (summary)

The whole Calm Wealth redesign in one place. JS-only: ships with `eas update` to 1.1.0 builds; no
schema, data-version, backup-format or native change.

- Phase 1 — `2165ff7` design tokens and shared primitives.
- Phase 2 — `1c41a89` Home, tab bar, FundCard.
- Phase 3 — `0c13844` Transactions list and sheet.
- Phase 4 — `7dd162b` Monthly plan.
- Domain fixes — `ce42e42`: A1 fund "pending" status (no "محتاج انتباه" on day 1), A2 transfer
  rate re-snapshot pinned by tests, A3 `INVALID_MODE`, A4 zero-limit plan line copy.
- Phase 5 — `1944804` Funds, Recurring, Due.
- Phase 6 — `5b90d68` Assets, Gold, Categories, Settings, Backup, App Lock.
- Phase 7 — polish, legacy alias removal, final QA (entry below).

---

## Unreleased (2026-10-05) — 1.1.0 · data v6 (OTA update) · Calm Wealth phase 7

Calm Wealth — phase 7: polish, alias removal, QA.

> JS-only. No store, schema or backup change.

**For users**
- Accounts can be archived and restored from the account sheet («أرشفة الحساب» / «استرجاع الحساب»).
- "+ حساب" and opening gold accept Arabic digits (e.g. ١٢٬٥٠٠) and show a clear message for an
  invalid number.
- Large amounts are never cut off: on the phone they shrink to fit; summary boxes stack on narrow
  screens.
- On a wide screen (web) content stays a readable width in the middle.
- Lists under a "+" button always end above it (Recurring, Categories were partly covered).
- One clear main button per screen ("وزّع أموالك" and empty-list actions became secondary where the
  screen already has one).

**Technical**
- Removed `Colors`, `FinanceColors`, `Fonts` and `hooks/use-color-scheme(.web).ts`; no hex in
  `app/` or `components/`. New tokens: `space.xxs`, `weight`, `type.amountInput`,
  `type.amountInputCompact`, `type.sheetTitle`, `size.readableMax`. All raw spacing, radius, font
  sizes and weights replaced by tokens; ProgressBar lost its deprecated `color`/`backgroundColor`.
- `Screen` adds the bottom inset to the content's own bottom padding (it used to override it,
  dropping `FAB_CLEARANCE` on stack screens) and caps width at 640 on web; `FormSheet` too.
- `Money` never clips (native `adjustsFontSizeToFit`, web `word-break`); `MetricGroup` stacks below
  96 px per cell; `EmptyState` gains `actionVariant`.
- Assets add-account / opening-gold use `parseAmount` (+1 test, 164 total); EditAccountSheet uses
  the existing `updateAccount({ archived })`.
- QA: web at 320/360/414/1280 px and 150% zoom, no horizontal overflow, 0 unlabeled icon buttons,
  0 console errors; tsc, lint, tests, expo-doctor and web export clean. Device checklist added to
  TECHNICAL.md.

---

## Unreleased (2026-10-05) — 1.1.0 · data v6 (OTA update) · Calm Wealth phase 6

Calm Wealth — phase 6: Assets, Gold, Categories, Settings, Backup, App Lock.

> JS-only (ships with `eas update` to 1.1.0 builds). No store, backup, data, schema or native
> changes; backup files are structurally identical and a pre-phase-6 export restores unchanged.

**For users**
- Assets: total assets first, then cash vs gold & investments (and liabilities when you have
  some); accounts grouped by Egypt / Saudi with "≈ ج.م" for other currencies; archived accounts in a
  collapsed group; gold with its current value and, quietly, cost and value difference (no
  red/green); "مربوط بـ …" when gold backs a fund; a clear empty state with "سجّل شراء ذهب".
- Tap a gold item for its details and delete; account delete moved into the account sheet (which
  can now also change the location).
- Categories: a simple list per section with "أساسي" tags and muted archived ones; choosing the
  type for a new expense category is required, with the message under the field.
- Settings grouped as السوق / التخطيط / البيانات / الأمان / عن التطبيق; one save button; backup
  status ("منذ 5 أيام"); technical details hidden by default.
- Backup sheets: errors appear under the password field; restore warns calmly before replacing.
- Lock screen: calm, centred, "بياناتك المالية محمية".
- Fund cards show "100%" and "تخطيت الهدف" past the target (the detail also shows the real %).

**Technical**
- New: `components/assets/HoldingSheet.tsx`, `components/assets/assetsUi.ts`,
  `components/settings/settingsUi.ts`, `fundPercent` in `components/funds/fundsUi.ts` (+3 tests;
  163 total). Deleted `components/ui/StatCard.tsx` (no users left).
- Rebuilt Assets, Categories and Settings screens; restyled EditAccountSheet, CategorySheet,
  ExportSheet, RestoreSheet and AppLockGate with their logic unchanged (handlers diff empty; only
  inline-error copies were added). `MetricGroup` gains a gold cell tone; `TransactionSheet` gains
  `initialType`.

---

## Unreleased (2026-10-05) — 1.1.0 · data v6 (OTA update) · Calm Wealth phase 5

Calm Wealth — phase 5: Funds, Fund detail, Recurring, Due.

> JS-only (ships with `eas update` to 1.1.0 builds). No store, data, schema or native changes;
> saved funds, fund movements and recurring rules keep exactly the same shape.

**For users**
- Funds tab: money to plan, then totals (reserved / needed this month / count), then funds by
  type; a clear empty state with "أنشئ صندوق طوارئ".
- Fund detail puts progress and the next step first (e.g. "محتاج X الشهر ده"), one main action
  (إضافة مبلغ, or اتدفعت for recurring bills), the key numbers, linked gold, and the history last
  — withdrawals are no longer red.
- Fund, add/withdraw, pay, distribute and cover sheets use the big amount field and calmer copy
  ("غطّي الفرق من الصناديق دي").
- Recurring: the next 30 days as a list with totals per currency, rules grouped by income /
  expenses / transfers with clear tags (تلقائي / بتأكيد / متوقف / انتهى). Turning a rule off no
  longer opens it.
- The recurring sheet asks the essentials first; end date and note are under "تفاصيل أكتر".
- Due inbox: missed items marked "فات ميعاده" (amber, not red), "تم" and "تخطّي" on every row,
  and "مفيش حاجة مستنياك." when it's empty.

**Technical**
- New pure helpers `components/funds/fundsUi.ts` and `components/recurring/recurringUi.ts`
  (+5 tests; 160 total).
- Rebuilt `app/(tabs)/goals.tsx`, `app/fund/[id].tsx`, `app/recurring.tsx`, `app/due.tsx`;
  restyled FundSheet, MoveMoneySheet (adds an إضافة/سحب segment), PaySinkingSheet, AssignSheet,
  CoverSheet, RuleSheet, ConfirmOccurrenceSheet with their logic sections unchanged.
- Recurring rows keep the Switch outside the Pressable (web fired both).

---

## Unreleased (2026-10-05) — 1.1.0 · data v6 (OTA update) · Fixes

> JS-only. No schema, data-version or persisted-shape change.

**Fixes**
- A1 — Funds are no longer "محتاج انتباه" from the first day of every month. New status
  **pending** ("الشهر ده"): this month's contribution isn't in yet but there's still time — more
  than 7 days left in the month, or the fund was created this month. Only the last 7 days turn a
  shortfall into **behind**. Home's next step only reacts to behind; Home orders funds behind →
  pending → nearest due.
- A2 — Transfer edits re-snapshot `rateToEGP` when the from-account currency changes. On
  inspection the store already did this (`updateTransaction` compares the from-account currency for
  transfers); new tests now pin both directions, no code change was needed.
- A3 — An invalid recurring mode reports the new `INVALID_MODE` ("طريقة التسجيل غير صالحة")
  instead of `INVALID_FREQUENCY`.
- A4 — A plan line with a 0 limit and spending says "مفيش ميزانية للبند ده: اتصرف X" (still the
  "over" state).
- Two existing tests were updated for the approved A1 behavior change (they asserted the old
  "behind from day 1" rule): the fundStatus test and the "fund behind" next-step test.

**Technical**
- `FundStatus` gains `'pending'`; `BEHIND_DAYS_LEFT = 7`; `fundStatus` uses `daysLeftInMonth`
  from planning.ts (circular import, used only at call time). `FUND_STATUS`, `STATUS_BADGES`,
  `fundStatusSentence`, `homeFunds` updated.
- `INVALID_MODE` error code + Arabic message; `lineSentence` zero-limit wording.
- Tests: 155 (+10 incl. the 7-vs-8-days boundary and "created this month").

---

## Unreleased (2026-10-05) — 1.1.0 · data v6 (OTA update) · Calm Wealth phase 4

Calm Wealth — phase 4: Monthly Plan.

> JS-only (ships with `eas update` to 1.1.0 builds). No store, data, schema or native changes;
> saved plans keep exactly the same shape.

**For users**
- The plan reads like a plan: a summary (expected income / planned / left to plan) with one clear
  status line, the safe-to-spend amount with fixed vs flexible explained once, lines grouped by
  أساسيات / رفاهيات / عطاء, fund contributions, spending outside the plan, and the recurring link.
- Each line: spent of limit, remaining, and a thin bar; "قرب الحد" (amber) for a flexible line at
  85 %+, "عدى الخطة بـ X" (red) only when really over, "اتدفع" for a paid fixed bill.
- Tap a line on the Plan screen to see where it stands and change its limit, kind or bucket, or
  remove it — saved right away. "+ أضف بند" works from the Plan screen too.
- Editing the plan: a live "المتبقي للتخطيط" at the top, a big expected-income field, and per line
  a ثابت/مرن switch, the limit and a remove button.
- "كل البنود" now groups categories under أساسيات / رفاهيات / عطاء (plan and transactions).
- No emoji or "✓" in the plan anymore.

**Technical**
- New `components/plan/PlanLineRow.tsx`, `components/plan/planUi.ts` (pure, tested),
  `components/ui/MetricGroup.tsx` (MonthlySnapshot now uses it).
- `SectionHeader` gains `trailing`; `MonthSwitcher` lost its outer margin (screens space it);
  `CategoryPicker` groups the expanded expense list and gains `forceExpanded` / `label`;
  `LineSheet` gains `progress`; `FormInput` right-aligns via style (web fix).
- PlanEditorSheet / AddLineSheet / LineSheet restyled with their logic unchanged; the Plan screen
  saves single-line edits through the existing `savePlan` (`withLine` / `withoutLine`).
- Tests: 145 (+6 for planUi).

---

## Unreleased (2026-10-05) — 1.1.0 · data v6 (OTA update) · Calm Wealth phase 3

Calm Wealth — phase 3: Transactions screen, TransactionRow, TransactionSheet.

> JS-only (ships with `eas update` to 1.1.0 builds). No store, data, schema or native changes;
> saved transactions keep exactly the same shape.

**For users**
- Transactions: the month summary from Home, filter chips, and each day as one calm grouped
  list; day totals are grey, never red; a clear empty state, and a one-line message when a
  filter has no match.
- Rows: an icon per type, the category (or "من ← إلى" for transfers, the gold name for gold),
  account and note on one line, small tags (لمرة واحدة / متكرر / مؤرشف), expenses in the regular
  text color, income green with "+", and "≈ … ج.م" under SAR/USD amounts.
- Adding a transaction is faster: a big amount field, the last-used category first (max 6 chips,
  "كل البنود" for the rest), the account as one line you tap to change, and the rarely used
  fields (note, one-time, make recurring) under "تفاصيل أكتر".
- The budget hint is calmer: ✓ "هيفضل X في …" or an amber "المبلغ ده هيعدّي ميزانية … بـ X".
- Missing amount / account / category is also shown under the field.

**Technical**
- New `components/transactions/`: `transactionUi.ts` (pure, tested), `CategoryPicker`,
  `AccountPicker`, `GoldFields`, `MoreDetails`. `TransactionSheet` keeps all state and save logic
  (diff of the logic section: only the inline-error additions).
- `TransactionRow` rebuilt on `ListRow` (new `titleColor`, `subtitleLines`, `accessory` props).
- `AmountInput`: hint icon; stretches with a flexing, style-centred input (web fix).
- `MonthlySnapshot`: `month` and `linkToTransactions` props. `DateFields` show Arabic dates.
- Tests: 139 (+5 for the transactions UI helpers).

---

## Unreleased (2026-10-05) — 1.1.0 · data v6 (OTA update) · Calm Wealth phase 2

Calm Wealth — phase 2: Home redesign, tab bar, navigation theme, FundCard.

> JS-only (ships with `eas update` to 1.1.0 builds). No store, data, schema or native changes.

**For users**
- New Home: greeting and date; **تقدر تصرف بأمان** as the main card (or "اعمل خطة الشهر");
  one **next step** card (cover spent fund money → due items → something due within 3 days →
  a fund that's behind → money to distribute); **هذا الشهر** (income / expense / net);
  **جاي قريب** (next 3 recurring items); up to 3 funds; money available to plan; a compact net
  worth card (Egypt / Saudi, cash vs gold); the backup nudge; the last 5 transactions with an
  empty state.
- Expenses are no longer shown in red; red is kept for real problems (spent fund money).
- Fund cards: "X من Y", a status chip (متقدم / على المسار / محتاج انتباه / بدون موعد), one
  sentence with what's needed, linked gold shown in gold on the progress bar.
- Calmer tab bar and headers on the warm background; new tab icons.
- Dates on Home are fully Arabic (no "Sept").

**Technical**
- New pure `components/dashboard/homeInsights.ts` (`nextBestAction`, `homeFunds`,
  `upcomingItems`, Arabic count/day phrases) + 8 tests (134 total).
- New `MonthlySnapshot`; rebuilt `SafeToSpendCard`, `RecurringCard`, `NetWorthCard`
  (now takes `state`), `BackupReminder` (InsightCard; `needsBackupReminder`), `UnassignedPanel`,
  `FundCard`; `labels.ts` gains `FUND_STATUS` / `fundStatusSentence` (`STATUS_BADGES` derived).
- `TransactionRow`: color by meaning, tokens, `formatMoney`, `formatDateAr`.
- `formatMoney` moved to pure `components/ui/formatMoney.ts` (re-exported by `Money`) and now
  puts an LRM before the sign so "−1,250" stays together after the Arabic symbol; new
  `formatDateAr.ts`.
- Navigation theme from tokens in `app/_layout.tsx`; tab bar restyle + icon mapping in
  `app/(tabs)/_layout.tsx` / `icon-symbol.tsx` (web-only taller bar so Arabic labels aren't
  clipped).
- Lint: the old BOM / unused-import warnings are gone (files rewritten).

---

## Unreleased (2026-10-05) — 1.1.0 · data v6 (OTA update) · Calm Wealth phase 1

Calm Wealth — phase 1: design tokens + shared UI primitives (no screen changes).

> JS-only (ships with `eas update` to 1.1.0 builds). No store, data, schema or native changes.

**For users**
- New calmer palette (warm off-white ground, deep green, gold) shows through the existing
  screens via the shared components: cards, chips, segmented controls, progress bars, form
  sheets and inputs, the "+" button and the month switcher. Metric tiles lose their colored top
  strip. Screen layouts are unchanged; they are redesigned one by one in the next phases.

**Technical**
- `constants/theme.ts` rewritten: `palette` / `colors` (`ThemeColors`, `ColorToken`), `space`,
  `radius`, `type` (+ `typography`, `TypeVariant`), `shadow`, `opacity`, `size`. `Colors`,
  `FinanceColors`, `Fonts` kept as deprecated aliases mapped onto the tokens (removal: phase 7).
- New primitives in `components/ui/`: `AppText`, `Button`, `StatusChip`, `Money` (+
  `formatMoney`), `AmountInput`, `FormField`, `ListRow` / `ListGroup`, `SectionHeader`,
  `InsightCard`, `EmptyState`.
- Refactored on tokens (same APIs): `Card` (+ `variant`), `Chip`, `Segment`, `ProgressBar`
  (+ `tone`, `goldPortion`; `color`/`backgroundColor` deprecated), `FormSheet` (+ `FormInput`,
  `FieldLabel`), `Fab`, `Screen`, `StatCard` (`accentColor` ignored), `CurrencyText`,
  `LoadingView`, `MonthSwitcher`. Safe-area logic untouched.
- RTL rule documented: LTR layout engine + explicit `row-reverse` / right-aligned text /
  LTR-isolated money.

---

## Unreleased (2026-10-03) — 1.1.0 · data v6 (OTA update) · safe areas

> JS-only (ships with `eas update` to 1.1.0 builds). No data or native changes.

**For users**
- Nothing is drawn under the status bar any more: screen titles, the settings gear and header
  buttons sit below it on every screen; status-bar icons are dark so they're visible on the light
  background.
- Sheets' last fields and buttons (حفظ / حذف…) are no longer hidden behind the Android navigation
  bar; on Android a sheet's header no longer sits under the status bar.
- The "+" buttons sit just above the tab bar on tab screens and above the navigation bar on
  المعاملات المتكررة / البنود.
- The lock screen content is centred within the visible area.

**Technical**
- New `components/ui/Screen.tsx` (the only outer layout for routes: `scroll`, `edges`,
  `contentStyle`, `refreshControl`, `header`, `overlay`) and `components/ui/Fab.tsx`
  (`placement: 'tab' | 'stack'`, `FAB_CLEARANCE`); five duplicated FAB styles removed.
- All routes migrated: tabs use `edges={['top']}`; stack screens use the native header +
  `edges={['bottom']}`; `fund/[id]` gets a default title in `app/_layout.tsx`.
- `FormSheet`: `useSheetInsets()` (Android top inset, bottom inset everywhere),
  `statusBarTranslucent` / `navigationBarTranslucent`. `AppLockGate` pads by the insets.
- `<StatusBar style="dark" />`. No `SafeAreaView` from `react-native`, no compensating
  hard-coded top paddings; direct `useSafeAreaInsets()` only in Screen, Fab, FormSheet and
  AppLockGate.

---

## Unreleased (2026-10-03) — 1.1.0 · data v6 (OTA update)

> JS-only: ships with `eas update` to 1.1.0 builds. No new native module, `app.json` unchanged,
> data version unchanged (`Category.archived` is optional; missing = not archived).

**For users**
- New **«أضف بند»** sheet in the plan editor with two tabs: **من الموجود** (categories not in the
  plan, by أساسيات / رفاهيات / عطاء, with search; then limit + ثابت / مرن) and **بند جديد** (name,
  required type, ثابت / مرن defaulting to مرن, limit in the plan currency; creates the category and
  the plan line together).
- Plan lines in edit mode are rows (name, ثابت/مرن, limit); tapping one opens a small sheet: limit,
  ثابت / مرن, **«نقل لـ»** (moves the category to another type, with a warning that it affects all
  its past and future transactions) and **«شيل من الخطة»**.
- New **البنود** screen (from Settings and from «أضف بند» → «إدارة البنود»): expenses by type and
  income; add, rename, move between types; **archive** categories that are used (or default) and
  restore them; delete only unused custom categories. Archived categories disappear from pickers
  and plan suggestions but still count in history and reports.

**Technical**
- `Category.archived?`. Operations: `addCategory` / `updateCategory` (trimmed names unique among
  active categories, kind and `isDefault` locked), `archiveCategory(id, archived)`,
  `deleteCategory` (custom + unused only, tombstone), exported `categoryInUse`, atomic
  `addCategoryWithPlanLine`. New error codes `CATEGORY_NAME_TAKEN`, `CATEGORY_KIND_LOCKED`,
  `DEFAULT_CATEGORY_DELETE`, `PLAN_NOT_FOUND`; clearer `CATEGORY_IN_USE` text.
- `selectors.pickerCategories(categories, kind, keepIds)` used by TransactionSheet, RuleSheet,
  PaySinkingSheet and AddLineSheet; `planSuggestion` skips archived categories.
- New `components/plan/AddLineSheet.tsx`, `LineSheet.tsx`, `labels.ts`;
  `components/categories/CategorySheet.tsx`; route `app/categories.tsx`; `Segment` accepts an
  unselected (`undefined`) value.
- Tests: 126 (+7 category management); one existing plan test now deletes a custom category
  (defaults can't be deleted any more).

---

## Unreleased (2026-10-03) — 1.1.0 · data v5 → v6

> **Needs a new native build** (`expo-notifications` added). App version bumped 1.0.0 → 1.1.0, so
> updates published from this code only reach 1.1.0 builds.

**For users**
- **Recurring income, expenses and transfers** (المعاملات المتكررة), reachable from the Plan tab
  and Settings: weekly / monthly / yearly, every N periods, day of month (31 → last day of
  short months), start and optional end date, approximate ("المبلغ بيتغير") amounts, pause/resume,
  edit, delete (past transactions stay). "جاي خلال 30 يوم" with income/expense totals.
- Two modes: **تلقائي** (recorded by the app on its date, including missed ones, when the app is
  opened) and **بتأكيد** (waits in the new **المستحقات** inbox with **تم** — editable amount,
  account, date, note — and **تخطّي**; missed months listed separately, oldest first).
- Dashboard: "عندك X مستحقات" card and a "جاي الأسبوع ده" line with the next 3 items.
- "خليها متكررة" button when editing a transaction: creates a monthly rule from it (that
  transaction counts as the first occurrence).
- Plan suggestions use recurring rules: recurring expenses become fixed lines at their monthly
  amount; recurring income becomes the expected income.
- Optional **تنبيهات المستحقات** in Settings (off by default): a local reminder at 10:00 on the
  due date of each "بتأكيد" item. Not available on the web.
- Existing recurring rules (if any) are kept and switched to "بتأكيد".

**Technical**
- Data v6: new `RecurringRule` shape (`kind` incl. transfer, `interval`, `dayOfMonth`, `startDate`,
  `endDate?`, `mode`, `variableAmount`, `skippedDates`, `note?`, `createdAt`; `nextDate` derived);
  `recurringRuleId?` + `occurrenceDate?` moved to every transaction type;
  `settings.dueNotificationsEnabled?`. `migrateV5toV6` (legacy rules → confirm, interval 1;
  idempotent); raw backup `@wealth_finance_state_backup_v5`.
- New pure engine `store/recurring.ts` (`occurrencesBetween`, `dueOccurrences`, `nextOccurrence`,
  `upcoming`, `monthlyEquivalent`, `reminderSchedule`).
- Operations: `addRecurringRule(input, linkTransactionId?)`, `updateRecurringRule`,
  `setRecurringActive` (resume skips the paused period), `deleteRecurringRule` (unlinks past
  transactions + tombstone), atomic idempotent `processDue` (current-rate snapshot),
  `confirmOccurrence`, `skipOccurrence`, `setDueNotifications`; error `OCCURRENCE_NOT_DUE`.
- `components/RecurringRunner.tsx` runs `processDue` after hydration and on foreground, and keeps
  scheduled reminders in sync. `utils/notifications(.web).ts` wraps `expo-notifications` 57.0.21
  (Android channel `due`); `app.json` plugin added.
- Routes `/recurring` and `/due`; `RuleSheet`, `ConfirmOccurrenceSheet`, `RecurringCard`;
  `planning.recurringMonthly`, `planSuggestion` / `emptyPlan` use recurring rules;
  `TransactionSheet` keeps occurrence links on edit.
- Tests: 119 (+18: schedule clamps/interval/yearly/weekly/endDate, processDue idempotence and
  skipped dates, confirm/skip and missed months, paused/resume, link from transaction, delete keeps
  history, monthly equivalent and SAR/EGP plan conversion, upcoming totals, migration v5 → v6).

---

## Unreleased — 1.0.0 · data v5

**For users**
- New **الخطة** tab: monthly plan by category (أساسيات / رفاهيات / عطاء), fixed vs flexible
  lines, fund contributions, "غير مخطط", and three ways to start (suggest from spending, copy last
  month, from scratch).
- Dashboard **«تقدر تصرف بأمان»** card with a per-day amount and an overspent warning; prompts
  "اعمل خطة الشهر" when there's no plan.
- Live budget hint while adding an expense ("هيفضل X…" / "هتعدّي ميزانية … بـ X").
- Settings shows app version, runtime and update id.
- The app can now receive over-the-air updates (after one new build).
- Project documentation (technical guide, user guide, this changelog).

**Technical**
- Data v5: `MonthlyPlan { id: plan-YYYY-MM, currency, expectedIncome, lines, fundContributions }`;
  `migrateV4toV5` (idempotent, re-keys plan tombstones). New `store/planning.ts`; `savePlan`,
  `copyPlan`, `deletePlan` operations; old lifestyle-only `safeToSpend` removed.
- `expo-updates` installed; `runtimeVersion: appVersion`, `updates.url`, `checkAutomatically: ON_LOAD`;
  EAS channels `preview` / `production`.
- EAS config: `eas.json` (development / preview APK / production), `android.package` and
  `ios.bundleIdentifier` `com.muhammad404.wealth`, `.easignore` keeping `store/seed.local.ts`.
- Shared `MonthSwitcher`; Plan tab registered between المعاملات and الأصول.
- Tests: 101 (`npm run test:logic`).

---

## 2026-10-03 — 1.0.0 · data v3 → v4 · `ad66d8c`

**For users**
- Accounts have a location (مصر / السعودية); net worth split by location.
- Transaction type **شراء ذهب** (cash → gold at cost, not an expense) and **«مصروف لمرة واحدة»**.
- **Settings** screen: exchange rates, gold prices (24k / 21k; 18k derived), tracking start date,
  import opening data.
- Encrypted **backup export / restore** (password-protected by default), weekly backup reminder.
- Optional **app lock** (fingerprint / face / device PIN).
- Arabic tab names: الرئيسية / المعاملات / الأصول / الصناديق.

**Technical**
- Data v3: `location`, `openingDate`, `oneTime`, `asset_purchase` transactions, `goldPrice21kEGP`,
  `trackingStartDate`, new default categories; `buyGold`, `updateGoldPurchase`, `updateSettings`,
  `replaceWithSeed`; month summary ignores transactions before the tracking start.
- Data v4: `updatedAt` on every entity, `tombstones`, `settings.deviceId`; every operation stamps
  `updatedAt` and logs deletions.
- `store/backup.ts`: AES-256-GCM + PBKDF2-SHA256 (200k), AAD-bound header, restore via the
  migration chain, pre-import / pre-restore snapshots.
- New deps: expo-file-system, expo-sharing, expo-document-picker, expo-local-authentication,
  @noble/ciphers, @noble/hashes.

---

## 2026-10-03 — 1.0.0 · data v2 · `5ddbdd7`

**For users**
- **الصناديق** tab: emergency / goal / sinking funds by priority, status badges, linked gold.
- Fund detail screen: add, withdraw, "اتدفعت" for sinking funds, movement history.
- «وزّعها» (distribute unassigned money with a suggested split) and «غطّيها» (cover overspending
  from funds).

**Technical**
- `allocateMany`, `withdrawMany`, atomic `paySinkingFund`; `suggestAllocation`, `planCover`,
  `sinkingMonthlySuggestion`; sinking `frequency` / `nextDueDate`; fund route `fund/[id]`.

---

## 2026-10-03 — 1.0.0 · data v2 · `0e8bbb2`

**For users**
- **المعاملات** tab: monthly list grouped by day, filters, income/expense/net cards.
- Add / edit / delete transactions; transfers between currencies with an editable received amount;
  Arabic digits accepted in amounts.

**Technical**
- `TransactionSheet`, `TransactionRow`, date picker (native + web), `parseAmount`,
  `transactionsForMonth`, `groupTransactionsByDay`; edits keep the rate snapshot unless the
  currency changes.

---

## 2026-10-03 — 1.0.0 · data v2 · `62cac38`

**For users**
- New data model: accounts, Arabic categories, transactions, funds, holdings.
- Dashboard: net worth, unassigned money, month net, funds with editing; Assets: edit account
  balance, gold profit/loss.
- Arabic error messages.

**Technical**
- Upgrade to Expo SDK 57; data model V2 with migration v0 → v1 → v2 (with raw backup); pure
  `operations.ts` with typed error codes; 28 logic tests.

---

## 2026-10-03 — 1.0.0 · data v1 · `0ac8217`

**For users**
- Screens stay in sync; consistent totals everywhere.

**Technical**
- Zustand + persist store, single-source selectors, template cleanup, personal seed moved out of git.

---

## 2026-06-06 — 1.0.0 · `eb5fee4`, `df3abe8`, `0879a88`

- Initial Expo Router project and first folder structure (dashboard and assets prototypes).
