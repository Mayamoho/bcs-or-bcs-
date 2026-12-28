package ai

import (
	"context"
	"fmt"
	"strings"

	"github.com/Mayamoho/bcs-or-bcs-/api/internal/contracts"
)

// Coach is the built-in helper. It uses fixed rules and the text of the question
// bank, so it always answers, costs nothing and needs no internet connection.
type Coach struct{}

// Name is stored with each answer.
func (Coach) Name() string { return "coach" }

// words holds one sentence in both languages.
type words struct{ en, bn string }

// in returns the sentence in the chosen language.
func (w words) in(language string) string {
	if language == "bn" {
		return w.bn
	}
	return w.en
}

// letter names an option the way the learner sees it on the screen.
func letter(option, language string) string {
	if language == "bn" {
		return strings.NewReplacer("A", "ক", "B", "খ", "C", "গ", "D", "ঘ").Replace(option)
	}
	return option
}

// digits writes the numbers of our own sentences in Bangla. Never use it for text from the
// question bank, because names such as H2O or IPv4 must stay as they are.
func digits(text, language string) string {
	if language == "bn" {
		return strings.NewReplacer("0", "০", "1", "১", "2", "২", "3", "৩", "4", "৪", "5", "৫", "6", "৬", "7", "৭", "8", "৮", "9", "৯").Replace(text)
	}
	return text
}

// tip is the help we can give for a whole subject.
type tip struct{ example, memory words }

// tips are used when a question has no example of its own.
var tips = map[string]tip{
	"Bangla Language & Literature": {
		words{"Think of a word you say every day, such as 'বিদ্যালয়'. Break it into its parts (বিদ্যা + আলয়) and the rule becomes visible.", "প্রতিদিন বলা একটি শব্দ ভাবুন, যেমন ‘বিদ্যালয়’। শব্দটি ভাঙলে (বিদ্যা + আলয়) নিয়মটি চোখে পড়ে।"},
		words{"Write the rule with one word of your own next to it.", "নিয়মের পাশে নিজের পছন্দের একটি শব্দ লিখে রাখুন।"}},
	"English Language & Literature": {
		words{"Put the word into a sentence about your day: 'I go to work by bus.' If it sounds natural and fits the rule, you will remember it.", "শব্দটি দিয়ে নিজের দিনের একটি বাক্য বানান: ‘I go to work by bus.’ বাক্যটি স্বাভাবিক শোনালে নিয়মটি মনে থাকবে।"},
		words{"Learn it inside a short sentence, not as a single word.", "একা শব্দ নয়, ছোট একটি বাক্যের ভেতরে শিখুন।"}},
	"Bangladesh Affairs": {
		words{"Tie the fact to something you have seen, such as a banknote, a monument or a road name.", "তথ্যটি চোখে দেখা কিছুর সঙ্গে মেলান, যেমন টাকার নোট, স্মৃতিসৌধ বা রাস্তার নাম।"},
		words{"Place the fact on a short timeline: before 1947, 1947 to 1971, after 1971.", "তথ্যটি ছোট একটি সময়রেখায় বসান: ১৯৪৭-এর আগে, ১৯৪৭ থেকে ১৯৭১, ১৯৭১-এর পরে।"}},
	"International Affairs": {
		words{"Imagine a group chat: every organisation has members, a purpose and a home city. Ask those three things each time.", "একটি গ্রুপ চ্যাট ভাবুন: প্রতিটি সংস্থার সদস্য, উদ্দেশ্য ও সদর দপ্তরের শহর আছে। প্রতিবার এই তিনটি জিজ্ঞেস করুন।"},
		words{"Remember the organisation, the year and the city as one line.", "সংস্থা, সাল ও শহর এক লাইনে মনে রাখুন।"}},
	"Geography, Environment & Disaster": {
		words{"Picture the map of Bangladesh: hills in the south-east, the sea in the south, big rivers through the middle.", "বাংলাদেশের মানচিত্রটি ভাবুন: দক্ষিণ-পূর্বে পাহাড়, দক্ষিণে সাগর, মাঝখানে বড় বড় নদী।"},
		words{"Point to the place on a map once. Your eyes remember it better than a list.", "একবার মানচিত্রে জায়গাটি দেখুন। তালিকার চেয়ে চোখের দেখা বেশি মনে থাকে।"}},
	"General Science": {
		words{"Look for it in the kitchen: boiling water, a salt solution and a pressure cooker explain a lot of science.", "রান্নাঘরে খুঁজুন: ফুটন্ত পানি, লবণের দ্রবণ আর প্রেশার কুকার অনেক বিজ্ঞান বুঝিয়ে দেয়।"},
		words{"Ask 'what causes it?' and 'what is its unit?' for each term.", "প্রতিটি বিষয়ে জিজ্ঞেস করুন: ‘কারণ কী?’ এবং ‘একক কী?’"}},
	"Computer & ICT": {
		words{"Compare the computer with a desk: RAM is the table you work on, and the disk is the drawer where things stay.", "কম্পিউটারকে পড়ার টেবিল ভাবুন: RAM হলো কাজের জায়গা, আর ডিস্ক হলো ড্রয়ার, যেখানে জিনিস থেকে যায়।"},
		words{"Write out the full form of each short name once.", "প্রতিটি সংক্ষিপ্ত নামের পূর্ণরূপ একবার লিখুন।"}},
	"Mathematical Reasoning": {
		words{"Use shopping money. If something costs 100 taka and the price rises by 10%, you pay 110 taka. Now use the numbers of the question.", "বাজারের টাকা দিয়ে ভাবুন। ১০০ টাকার জিনিসের দাম ১০% বাড়লে দিতে হয় ১১০ টাকা। এবার প্রশ্নের সংখ্যাগুলো বসান।"},
		words{"Try 100 or a small number first, then do the real calculation.", "প্রথমে ১০০ বা ছোট একটি সংখ্যা দিয়ে চেষ্টা করুন, তারপর আসল হিসাব করুন।"}},
	"Mental Ability": {
		words{"Look at bus numbers on the road: 2, 4, 8, 16. Ask how each number becomes the next one.", "রাস্তায় বাসের নম্বর ভাবুন: ২, ৪, ৮, ১৬। একটি সংখ্যা কীভাবে পরেরটি হলো, সেটি দেখুন।"},
		words{"Write the difference between neighbours. The pattern often appears at once.", "পাশাপাশি দুটির পার্থক্য লিখুন। প্যাটার্ন প্রায়ই তখনই ধরা পড়ে।"}},
	"Ethics & Good Governance": {
		words{"Think of a shopkeeper who returns extra change even when nobody is watching. Doing right without being forced is ethics.", "এমন এক দোকানির কথা ভাবুন, যিনি কেউ না দেখলেও বাড়তি টাকা ফেরত দেন। চাপ ছাড়া ঠিক কাজ করাই নৈতিকতা।"},
		words{"Link each idea to one key word, such as transparency = open information.", "প্রতিটি ধারণা একটি মূল শব্দে বাঁধুন, যেমন স্বচ্ছতা = খোলা তথ্য।"}},
}

// general is used for subjects an admin added later.
var general = tip{
	words{"Explain the idea to a friend in one sentence. If you can do that, you know it.", "ধারণাটি এক বাক্যে বন্ধুকে বোঝান। পারলে বুঝবেন, বিষয়টি আপনার জানা।"},
	words{"Read the correct answer aloud twice and try the question again tomorrow.", "সঠিক উত্তরটি দুবার জোরে পড়ুন এবং কাল প্রশ্নটি আবার চেষ্টা করুন।"},
}

// Explain builds an explanation from the bank.
func (Coach) Explain(_ context.Context, r ExplainRequest) (Explanation, error) {
	q, l := r.Question, r.Language
	help, known := tips[q.SubjectName]
	if !known {
		help = general
	}
	right := letter(q.Correct, l) + ") " + q.Option(q.Correct)
	out := Explanation{
		Summary:    fmt.Sprintf(words{"The correct answer is %s.", "সঠিক উত্তর %s।"}.in(l), right),
		WhyCorrect: q.Explanation,
		Example:    q.SimpleExample,
		MemoryTip:  help.memory.in(l),
	}
	if out.WhyCorrect == "" {
		out.WhyCorrect = fmt.Sprintf(words{"This question tests %s. The option that fits is %s.", "প্রশ্নটি %s থেকে এসেছে। মানানসই উত্তর %s।"}.in(l), q.Topic, right)
	}
	if out.Example == "" {
		out.Example = help.example.in(l)
	}
	if r.Selected == Skipped {
		out.WhyWrong = words{"You left this one empty, so you lost no marks. Now that you know it, answer it next time.", "আপনি এটি ফাঁকা রেখেছিলেন, তাই নম্বর কাটেনি। এখন জানলেন, পরের বার উত্তর দিন।"}.in(l)
	} else {
		out.WhyWrong = fmt.Sprintf(words{"You chose %s. It does not answer what the question asks. Compare it with %s and look for the word that makes the difference.",
			"আপনি %s বেছেছেন। প্রশ্নে যা চাওয়া হয়েছে, এটি তার উত্তর নয়। সঠিক উত্তরটির পাশে রেখে দেখুন: %s। কোন শব্দটি পার্থক্য গড়ে দেয়?"}.in(l),
			letter(r.Selected, l)+") "+q.Option(r.Selected), right)
	}
	return out, nil
}

// Strategy builds a seven-day plan from the learner's numbers.
func (Coach) Strategy(_ context.Context, r StrategyRequest) (Strategy, error) {
	l, st := r.Language, r.Stats
	name := func(t contracts.Tally) string { // subject name in the chosen language
		if l == "bn" && t.SubjectBn != "" {
			return t.SubjectBn
		}
		return t.Subject
	}
	// weakTopics names up to two topics of a subject, weakest first.
	weakTopics := func(subject int) string {
		var names []string
		for _, t := range st.Topics {
			if t.SubjectID == subject && t.Accuracy < 0.8 && len(names) < 2 {
				if l == "bn" && t.TopicBn != "" {
					names = append(names, t.TopicBn)
				} else {
					names = append(names, t.Topic)
				}
			}
		}
		if len(names) == 0 {
			return words{"mixed questions", "মিশ্র প্রশ্ন"}.in(l)
		}
		return strings.Join(names, ", ")
	}
	var out Strategy
	var focus []contracts.Tally // the subjects to work on, most marks at stake first
	for _, s := range st.Subjects {
		if s.Accuracy >= 0.7 && len(out.Strengths) < 3 {
			out.Strengths = append(out.Strengths, name(s))
		}
		if len(focus) < 3 {
			focus = append(focus, s)
		}
	}
	if len(focus) == 0 {
		return out, errBadOutput // the service asks for more practice before it comes here
	}
	for _, s := range focus {
		out.Weaknesses = append(out.Weaknesses, Point{Title: name(s), SubjectID: s.SubjectID, Accuracy: s.Accuracy, AtStake: s.MarksAtStake, Detail: digits(fmt.Sprintf(
			words{"You got %.0f%% right. About %.0f marks are at stake here in the real exam. Start with: %s.", "আপনি %.0f%% ঠিক করেছেন। আসল পরীক্ষায় এখানে প্রায় %.0f নম্বর ঝুঁকিতে। শুরু করুন: %s।"}.in(l),
			s.Accuracy*100, s.MarksAtStake, weakTopics(s.SubjectID)), l)})
	}
	at := func(i int) contracts.Tally { return focus[i%len(focus)] } // repeats when there are fewer than three
	study := words{"Read the basics of %s for 30 minutes, then do one Daily Practice set in this subject.", "%s: মূল বিষয়গুলো ৩০ মিনিট পড়ুন, তারপর এই বিষয়ে একটি ডেইলি প্র্যাকটিস দিন।"}.in(l)
	again := words{"Write down the rules you missed in %s, then practise again without notes.", "%s: যে নিয়মগুলো ভুল হয়েছে সেগুলো লিখুন, তারপর না দেখে আবার অনুশীলন করুন।"}.in(l)
	out.Headline = fmt.Sprintf(words{"Put your first hours into %s. It can win you the most marks.", "সবার আগে ধরুন %s। এখান থেকেই সবচেয়ে বেশি নম্বর বাড়তে পারে।"}.in(l), name(focus[0]))
	out.DailyPlan = []DayPlan{
		{1, name(at(0)), fmt.Sprintf(study, weakTopics(at(0).SubjectID)), contracts.ModeDailyPractice, at(0).SubjectID},
		{2, name(at(0)), fmt.Sprintf(again, weakTopics(at(0).SubjectID)), contracts.ModeDailyPractice, at(0).SubjectID},
		{3, name(at(1)), fmt.Sprintf(study, weakTopics(at(1).SubjectID)), contracts.ModeDailyPractice, at(1).SubjectID},
		{4, words{"Mistake Vault", "ভুলের ভাণ্ডার"}.in(l), words{"Retry 20 vault questions. Read the explanation of each one you miss again.", "ভাণ্ডারের ২০টি প্রশ্ন আবার দিন। আবার ভুল হলে ব্যাখ্যা পড়ুন।"}.in(l), contracts.ModeVaultRetry, 0},
		{5, name(at(2)), fmt.Sprintf(study, weakTopics(at(2).SubjectID)), contracts.ModeDailyPractice, at(2).SubjectID},
		{6, words{"Speed", "গতি"}.in(l), words{"Do one Quick Commute Run. Aim for about 35 seconds per question.", "একটি কুইক কমিউট রান দিন। প্রতি প্রশ্নে প্রায় ৩৫ সেকেন্ড লক্ষ্য রাখুন।"}.in(l), contracts.ModeQuickRun, 0},
		{7, words{"Full Mock Exam", "পূর্ণাঙ্গ মডেল টেস্ট"}.in(l), words{"Take a full mock in one sitting, then review every wrong answer the same day.", "একটানা একটি পূর্ণাঙ্গ মডেল টেস্ট দিন এবং সেদিনই সব ভুল উত্তর দেখুন।"}.in(l), contracts.ModeFullMock, 0},
	}
	out.ExamTactic = tactic(st.Guess).in(l)
	return out, nil
}

// tactic turns the Guess Coach result into one sentence.
func tactic(g contracts.GuessReport) words {
	switch g.Advice {
	case "keep":
		return words{"Your guesses earn marks. Keep guessing when you can remove at least one option.", "আপনার অনুমান নম্বর বাড়াচ্ছে। অন্তত একটি অপশন বাদ দিতে পারলে অনুমান চালিয়ে যান।"}
	case "skip":
		return words{"Your guesses cost marks. Leave a question empty unless you can remove two options.", "আপনার অনুমানে নম্বর কমছে। দুটি অপশন বাদ দিতে না পারলে প্রশ্নটি ফাঁকা রাখুন।"}
	case "narrow":
		return words{"Your guesses neither win nor lose marks. Guess only when two options are left.", "আপনার অনুমানে লাভ-ক্ষতি প্রায় সমান। দুটি অপশন বাকি থাকলেই কেবল অনুমান করুন।"}
	}
	return words{"One wrong answer cancels half a correct one. Guess only when you can remove two options, and tap 'I am guessing' so we can measure it.", "একটি ভুল উত্তর অর্ধেক সঠিক উত্তর কেটে নেয়। দুটি অপশন বাদ দিতে পারলে তবেই অনুমান করুন, আর ‘অনুমান করছি’ চাপুন, যাতে আমরা হিসাব রাখতে পারি।"}
}
