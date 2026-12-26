# Gravity unified founder preview — 2026-12-26

Consolidates #173 and #189 (Gravity, past-tense musical discussion) and #174 (Word Shot, See It Say It) on main 60edfd4. Preserves original branches. Navigation conflict resolution includes the TAOS for Mac account row. Gravity links to the existing games route; both keep their original gates. Games retain the original static deck; consented personal history is separate.

Local test: set NEXT_PUBLIC_ENABLE_TUTOR=1, NEXT_PUBLIC_ENABLE_STUDY=1, NEXT_PUBLIC_ENABLE_GRAVITY=1 in local/branch-only preview configuration. Keep NEXT_PUBLIC_ENABLE_GAMES unset/0 (founders only). TAOS_DAILY_EMAIL=off for isolated preview. Configure approved song links as described in docs/gravity-musical-discussion.md. No production flags, migrations, email sends or provider calls are needed.

Sign in as founder, open /tutor?gravity=1, select the past discussion, review a day and weekly passage, listen to both versions, practice Sentence Builder, then follow Games and play both modes. Check both directions, account switch, and flag-off/non-founder behavior. CI and physical-phone review required before production. Do not merge this draft without review.
