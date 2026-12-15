// Edit this file to fill the museum with your own letters.
// text: the letter. Use \n for a new line.
// image: optional. Put a scan or photo of a handwritten letter in the "letters" folder,
//        then write image: "letters/my-letter.jpg" and it will hang in the frame instead of typed text.
// Letters marked "Sample letter" are placeholders. Replace them before you share the site.
window.ROOMS = [
  {
    id: "stayed", short: "Stayed", numeral: "I", name: "Letters to Someone Who Stayed",
    note: "For the people who remained.",
    exhibits: [
      {
        title: "Forever", date: "Undated", image: "",
        text: "In the moments of my distresses, you’re forbearing.\nIn the moments of my wariness, you’re forgiving.\nIn the moments of my weaknesses, you’re forthcoming.\nIn the living moments, you’re my forever."
      },
      {
        title: "Thank You for Staying", date: "Sample letter", image: "",
        text: "You never asked me to be braver, only to be honest.\nI keep both of those lessons close, and I hope you know how often I think of them."
      },
      {
        title: "Home", date: "Sample letter", image: "",
        text: "Home is not a place.\nIt is the sound of you saying my name from the next room."
      }
    ]
  },
  {
    id: "myself", short: "Myself", numeral: "II", name: "Letters to Myself",
    note: "Kind words, saved for later.",
    exhibits: [
      {
        title: "Read This on a Bad Day", date: "Sample letter", image: "",
        text: "It is allowed to be tired.\nIt is allowed to begin again slowly.\nDrink some water, then try one small thing."
      },
      {
        title: "To Next Year’s Me", date: "Sample letter", image: "",
        text: "I hope you are gentler than I was.\nI hope you remembered to rest.\nI hope you are still curious."
      },
      {
        title: "You Did Enough", date: "Sample letter", image: "",
        text: "Not everything has to be finished today.\nSome of it only has to be started."
      }
    ]
  },
  {
    id: "unsent", short: "Unsent", numeral: "III", name: "Letters Never Sent",
    note: "Things that stayed in the drawer.",
    exhibits: [
      {
        title: "For the One I Never Told", date: "Sample letter", image: "",
        text: "I almost said it, more than once.\nMaybe the almost was the letter."
      },
      {
        title: "To Someone Far Away", date: "Sample letter", image: "",
        text: "The distance has not changed how I think of you.\nOnly how often I can say so."
      },
      {
        title: "What I Meant", date: "Sample letter", image: "",
        text: "I said fine, and I meant thank you.\nI said later, and I meant I was afraid."
      }
    ]
  }
];

// Beginnings offered in the Writing Room.
window.PROMPTS = [
  "Dear you,",
  "I never told you that",
  "Thank you for",
  "If I could write you one more line,",
  "To the person I was last year,"
];
