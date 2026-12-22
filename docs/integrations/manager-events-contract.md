# Manager app: the events calendar the dashboard reads

Section 18 of the change brief keeps events as its own section holding the event calendar. The owner's
decision (23 Dec 2026) is that the calendar is entered in the manager app — a manager types in the whole
month — and the dashboard reads it from there. It is not a sheet tab.

The manager app has not shipped this yet. Until it does, the dashboard's events block shows its No data
state. It never shows an empty month, because an empty month is a claim about the world and no source
has made it.

## What the dashboard calls

`POST <manager project>/rest/v1/rpc/central_events` with `{ "p_from": "YYYY-MM-DD", "p_to": "YYYY-MM-DD" }`,
using the same anonymous key the dashboard already holds for the service report counts.

This is the same pattern as `service_report_counts`: one security-definer function on the manager
project, returning rows for a window and nothing else. It keeps the manager project's tables closed to
an anonymous reader while still letting the dashboard ask one question.

Statuses the dashboard understands:

| answer | the dashboard shows |
| --- | --- |
| `200` with an array (possibly empty) | the calendar for that window; an empty array is a real "no events" |
| `404` or `400` | No data — the contract is not implemented yet |
| `401`/`403` | the block says the source is not answering, not that there are no events |
| anything else | the block says the source is not answering |

## The rows it must return

One row per event. Column names are the contract; extra columns are ignored.

| column | type | meaning |
| --- | --- | --- |
| `business_date` | `date` | the night the event is on, Asia/Kolkata |
| `outlet` | `text` | `kampai`, `embassy-elan`, `embassy-vasant`, `basque`, `embassy-catering` |
| `title` | `text` | what the event is called, as the manager typed it |
| `event_type` | `text` | optional: the manager's own category, shown when present |
| `covers` | `integer` | guests expected or served, `null` when the manager did not fill it |
| `start_time` | `time` | local start time, `null` when unknown |
| `value_inr` | `numeric` | the booked value, `null` when unknown |
| `status` | `text` | optional: `tentative`, `confirmed`, `cancelled` as the manager sets it |

Rules the dashboard relies on:

- A null is unknown and is never drawn as zero. `covers: null` shows as `—`, not as 0 guests.
- A cancelled event stays in the response with `status = 'cancelled'`; the calendar draws it faded
  rather than dropping it, so a night that was booked and then cancelled does not look empty.
- The window is inclusive at both ends.
- No guest names, phone numbers or notes: the calendar shows the event, not the guest.

## What the dashboard does with it

- `/api/events?from=&to=` serves the rows as CSV; the Events tab draws one dot per event per night,
  coloured by outlet, and a night opens the events on it.
- A night with no rows in a window the source answered is a true "no event that night".
- A window the source did not answer is never called empty.
