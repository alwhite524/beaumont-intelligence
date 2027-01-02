# 2021 video coverage screening

Screened July 20, September 7, September 21, October 5, November 16, December 7 and December 21 against the locally collected minutes and existing transcripts. This is a source inventory and preliminary screening, not a determination that each video contains all public proceedings. The video-coverage warnings remain in place pending recording checks.

| Meeting | Minutes adjournment | Existing transcript screening |
| --- | --- | --- |
| July 20 | 12:30 a.m. | Supplied transcript exists; starts amid speech and continues to approximately 7:31:20. Two separately listed videos were previously unavailable. |
| September 7 | 9:51 p.m. | Supplied transcript exists; starts amid speech and runs to 4:53:32. A previously extracted short recording segment covers part of item 14 only. |
| September 21 | 7:50 p.m. | Supplied transcript opens with the dated closed session and runs to approximately 2:52:02. |
| October 5 | 8:33 p.m. | Supplied transcript opens with the dated closed session and continues through the closing remarks. |
| November 16 | 7:46 p.m. | Automatic captions begin mid-sentence, include a long closed-session gap, and continue through adjournment; see the portal inventory for source qualifications. |
| December 7 | 10:07 p.m. | YouTube automatic captions collected; coverage remains unverified. |
| December 21 | 8:32 p.m. | YouTube automatic captions collected; coverage remains unverified. |

The public September 7 YouTube page displayed the expected meeting title and duration of 4:53:44, but browser playback was not independently checked for speech or coverage. An attempted programmatic download of the recordings encountered YouTube bot verification; a browser media download attempt also failed. Do not infer that the videos are missing or incomplete from these access failures. For each meeting, check the actual recording against the public-session opening, agenda sequence, any gaps and minutes-backed adjournment before changing its coverage status. Keep same-day sessions distinct.

## December caption exports

YouTube's transcript export supplied uncorrected automatic captions for December 7 and December 21, preserved in `docs/transcripts/2021-12-07-city-council-auto-captions.txt` and `docs/transcripts/2021-12-21-city-council-auto-captions.txt`. The December 7 captions identify the 5:05 p.m. closed session, 6:32 p.m. regular session and 10:07 p.m. adjournment, matching the minutes. The December 21 captions identify the dated closed session, 6:28 p.m. regular session and 8:32 p.m. adjournment, matching the minutes. Both contain long caption gaps around closed session; December 7 has another 3 minute 21 second caption gap near 4:43:11–4:46:32 that needs recording review. The December 21 player showed 4:04:50 and December 7 showed 5:04:50. These observations do not independently establish continuous public-session recording coverage; retain the coverage flags until the recordings and gaps can be checked.

## Deployment and visual checks

The production site served both December caption files with HTTP 200. Their text matched the committed local files after normalizing line endings. The December 7 YouTube player displayed the Council chamber at 4:43:10 and 4:45:00, within the caption gap; still frames do not establish audio continuity or what was said. The December 21 player displayed a Council meeting frame labeled December 21, 2021 at 4:04:10, shortly before the captioned adjournment. These visual spot checks do not establish full recording coverage; warnings remain pending audio or equivalent evidence.

## Caption-gap audit and source access

A timestamp scan of the existing caption files found the following gaps longer than two minutes. These are intervals without caption entries, not proof of missing video or missing speech. Context around each gap still needs recording review.

- July 20: 0:06:13–1:03:51, 3:19:55–3:29:08, 3:30:56–3:33:03, and 3:33:03–3:35:16.
- September 7: 0:00:58–0:04:40, 0:04:40–0:12:57, 0:12:57–0:25:26, 0:27:26–0:37:25, 0:37:25–1:10:52, 1:10:52–1:15:35, and 2:52:13–2:58:12.
- September 21: 0:02:02–1:01:15.
- October 5: 0:02:38–1:16:07.
- November 16: 0:06:09–1:19:34 and 1:19:34–1:24:29.
- December 7: 0:11:17–1:21:44 and 4:43:11–4:46:32.
- December 21: 0:05:58–1:58:24.

A connected Google Drive search for video files matching Council, 2021 and Beaumont found no matching media. The project transcripts and caption exports remain useful leads; none of these checks independently verifies audio, the contents of the gaps, or uninterrupted public-session coverage.

## Alternative audio-source checks

The City’s September 7 and December 7 published agendas direct viewers to the City’s YouTube page for recorded meetings. A browser check of the December 21 YouTube player showed that playback could be started; its page-asset inventory exposed no downloadable video asset, so this did not provide audio for independent review. A connected Google Drive search found no matching video files. These access results do not establish missing video or missing speech. The existing caption gaps and all seven coverage flags still require recording-level verification.

## December 21 caption-to-minutes screening

The automatic captions identify the regular-session opening at approximately 2:00:18, the separate minutes vote followed by the shared consent motion for items 2–4 at about 2:03, the item 5 public hearing near 2:04, and the Successor Agency item 6 near 2:08. They show item 8 introduced out of order and held while item 7 was addressed near 2:19–2:25, then identify item 9 around 2:30 and items 13 and 14 around 3:02 and 3:15. These are caption-based review leads, not verified item timestamps or a substitute for the official minutes. The recording ends after the captioned 8:32 p.m. adjournment, matching the minutes.

A further browser attempt started the December 21 video near the regular-session opening, but the browser media-download function failed again. The player was stopped afterward. Audio, uninterrupted public-session coverage, and the caption gap still require independent verification; the coverage warning remains.

## November 16 caption-to-minutes screening

The automatic captions identify consent discussion around 1:28 and agenda items 8–15 in the subsequent public session. For item 11, the captions introduce wastewater change order 21 around 1:49:53, then describe a motion for change order 22 and a correction from 21 to 22 around 1:53:54–1:54:12. The official minutes likewise label the item 21 but record the approved motion as 22 for up to $28,006.52. The captioned correction is a lead, not independently verified recording audio; consult the minutes and packet and check the actual recording before resolving the discrepancy or publishing a timestamp. Captioned adjournment at 7:46 p.m. matches the minutes. The coverage warning remains.
