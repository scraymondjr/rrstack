# Example: confirming a recovery code

An app shows a recovery code once. The person saves it, then types its last characters back. Only then does the code start to work.

**Before.** If the page reloads before the check, the app makes a new code and shows it on the same screen. Someone who saved the first code reads "Those are not the last characters", again and again. They report "the check is broken". The check runs on the device, so the server has nothing to show.

| Cause | The person saw | Told apart by |
| --- | --- | --- |
| Mistyped | "Not the last characters" | Nothing |
| Code was replaced after a reload | "Not the last characters" | Nothing |
| Server refused to save it | Generic error | Nothing |

Three causes, three different fixes, and no way to tell them apart. Someone had to read the code.

**After.**

| Cause | The person sees | Told apart by | Who notices | Next action |
| --- | --- | --- | --- | --- |
| Mistyped | "That does not match the code shown a moment ago" | Message, and "Show it again" | The person, at once | Look again |
| Code was replaced after a reload | On reopening: "This is a new code. Replace any you saved before" | Message at the moment of the change | The person, before saving | Save the new one |
| Server refused to save it | "Your code is right, but it was not saved" and a cause code | Cause code, also counted on the server | The person, and a count of refusals | Try again, then look up the code |

**Never recorded:** the code or any part of it, including what was typed.

What fixed it was two sentences on the screen. No log was needed for the most confusing cause.
