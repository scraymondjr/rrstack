// Stand-in replies showing each kind of block, used by the tests and the screenshots. Fictional people.
export const SAMPLES = {
  picker: {
    ask: 'Give me options for how many doors the promise should name.',
    reply: 'The brief says about 20–150 doors and the ideas ledger says under about 100, so one of them has to give.',
    blocks: [{ type: 'picker', title: 'Which size of manager do we name in the promise?', options: [
      { label: '20–100 doors', note: 'Fits a one or two person office. Turns away some bigger buyers.', recommended: true },
      { label: '20–150 doors', note: 'As written now. More buyers, but the larger ones often have software already.' },
      { label: 'No number', note: 'Shortest sentence. Harder for a manager to tell it is meant for them.' }] }],
  },
  table: {
    ask: 'Compare flat, per-door and per-repair pricing.',
    reply: 'Flat is the only one a manager can predict. This is a sketch; the files only settle on $199 flat.',
    blocks: [{ type: 'table', title: 'Three ways to charge', columns: ['Approach', 'A 60-door manager pays', 'Good', 'Not so good'], rows: [
      { cells: ['Flat monthly', '$199 a month', 'Same bill every month, easy to say yes to', 'Large managers pay less than they might'], recommended: true },
      { cells: ['Per door', '$3 a door, so $180', 'Grows with the customer', 'Needs a door count, and arguments about it'] },
      { cells: ['Per repair', '$15 each, so $90 to $300', 'Pay only for what is used', 'A bad month brings a bad bill'] }] }],
  },
  flow: {
    ask: 'Show the box 2 flow.',
    reply: 'The ordinary repair runs from Tuesday evening to Friday, and Maria acts three times.',
    blocks: [{ type: 'flow', title: 'A leak under the sink', steps: [
      { who: 'Sam, Tue 6:12 PM', action: 'Reports water under the sink on a web form, with a photo.', outcome: 'Gets the "we got it" message within a minute.' },
      { who: 'The desk, same time', action: "Checks the report against Maria's written list.", branches: [
        { if: 'Leak has stopped', then: 'Urgent. Maria gets one card with a drafted job for Joe.' },
        { if: 'Any doubt', then: 'Treated as an emergency. On-call is alerted until someone responds.' }] },
      { who: 'Maria, 6:20 PM', action: 'Taps "Send to Joe".' },
      { who: "Joe's Plumbing, Wed 11 AM", action: 'Offers Friday at 9 AM, after one reminder.', outcome: 'Maria confirms and Sam is told.' },
      { who: 'Sam, Fri afternoon', action: "Confirms it's fixed.", outcome: 'Maria closes it, and it appears in her weekly report.' }] }],
  },
  preview: {
    ask: "Let me click through Maria's card.",
    reply: 'This is a sketch of box 3; no screens are designed yet.',
    blocks: [{ type: 'preview', title: "Maria's phone, Tuesday evening", look: 'screens', items: [
      { label: 'New request', lines: ['Water under the kitchen sink', 'Unit 4, Sam. Valve is off and the water has stopped. One photo.', "A job for Joe's Plumbing is ready to send."], button: 'Send to Joe' },
      { label: 'Sent', lines: ['Sent to Joe at 6:20 PM', "If he hasn't answered by 10:20 tomorrow, he gets one reminder."], button: 'See his reply' },
      { label: 'Joe replied', lines: ['Joe can come Friday at 9 AM', 'Sam will be told once you confirm.'], button: 'Confirm Friday' }] }],
  },
  steps: {
    ask: 'Walk me through the gas smell example.',
    reply: 'We never send a vendor ourselves in an emergency.',
    blocks: [{ type: 'preview', title: 'Sam smells gas', look: 'steps', items: [
      { label: 'Sam reports it', lines: ['He is told at once to leave and call emergency services.'] },
      { label: 'On-call is alerted', lines: ['The alert repeats until someone responds.'] },
      { label: 'Someone answers', lines: ['The alerts stop, and who answered is kept in the history.'] }] }],
  },
  checklist: {
    ask: 'Show me what box 4 needs from me as a checklist.',
    reply: 'Box 4 needs one yes from you.',
    blocks: [{ type: 'preview', title: 'Before box 4 can open', look: 'checklist', items: [
      { label: 'Say yes to putting it online', lines: ['A private link that refuses strangers'] },
      { label: 'Open the link on your phone', lines: [] },
      { label: 'Ask someone else to try it', lines: ['They should be refused'] }] }],
  },
};
