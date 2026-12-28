package ai

import (
	"cmp"
	"context"
	"fmt"
	"math"
	"slices"
	"strconv"
	"strings"

	"github.com/Mayamoho/bcs-or-bcs-/api/internal/contracts"
)

// This file is the head of the coach: it turns numbers into findings, a goal and a week of work.
// Gemini may only rewrite texts around these results, never the results themselves.

// methods tell how to study each subject. They are the same for everybody; the topics and
// numbers around them are personal.
var methods = map[string]words{
	"Bangla Language & Literature":      {"Make a two-column list, writer and work, and cover one column. For grammar learn one rule with three examples of your own.", "দুই কলামে লেখক ও বই লিখুন, এক কলাম ঢেকে মিলিয়ে দেখুন। ব্যাকরণে একটি নিয়মের সঙ্গে নিজের তিনটি উদাহরণ লিখুন।"},
	"English Language & Literature":     {"Learn words in sentences, ten a day. For literature keep one line for each writer: period, work, one character.", "প্রতিদিন দশটি শব্দ বাক্যের ভেতরে শিখুন। সাহিত্যে প্রতি লেখকের জন্য এক লাইন রাখুন: যুগ, বই, একটি চরিত্র।"},
	"Bangladesh Affairs":                {"Work along a timeline: 1947, 1952, 1966, 1971. Read five articles of the constitution a day and say their number aloud.", "সময়রেখা ধরে পড়ুন: ১৯৪৭, ১৯৫২, ১৯৬৬, ১৯৭১। প্রতিদিন সংবিধানের পাঁচটি অনুচ্ছেদ পড়ে নম্বরসহ মুখে বলুন।"},
	"International Affairs":             {"Keep a table with organisation, year, city and purpose. Read the world page of a newspaper for 15 minutes a day.", "একটি ছকে সংস্থা, সাল, শহর ও উদ্দেশ্য লিখুন। প্রতিদিন ১৫ মিনিট পত্রিকার আন্তর্জাতিক পাতা পড়ুন।"},
	"Geography, Environment & Disaster": {"Study with a map open. Draw the rivers and hills of Bangladesh once from memory, then compare.", "মানচিত্র খুলে পড়ুন। বাংলাদেশের নদী ও পাহাড় একবার না দেখে আঁকুন, তারপর মিলিয়ে নিন।"},
	"General Science":                   {"Read the science book of classes 9 and 10 chapter by chapter. After each page ask: what is the cause, what is the unit?", "নবম-দশম শ্রেণির বিজ্ঞান বই অধ্যায় ধরে পড়ুন। প্রতি পৃষ্ঠার পর জিজ্ঞেস করুন: কারণ কী, একক কী?"},
	"Computer & ICT":                    {"Write full forms on cards and repeat them. Convert two numbers a day between decimal, binary and hexadecimal.", "পূর্ণরূপগুলো কার্ডে লিখে বারবার দেখুন। প্রতিদিন দুটি সংখ্যা দশমিক, বাইনারি ও হেক্সাডেসিমালে বদলান।"},
	"Mathematical Reasoning":            {"Solve on paper, not in your head. Do five problems of one type before you go to the next type.", "মনে মনে নয়, কাগজে করুন। এক ধরনের পাঁচটি অঙ্ক শেষ করে তবেই পরের ধরনে যান।"},
	"Mental Ability":                    {"Train a little every day, ten questions with a clock. Write down the trick of each puzzle you missed.", "প্রতিদিন অল্প করে করুন, ঘড়ি ধরে দশটি। যে ধাঁধা ভুল হয়, তার কৌশলটি লিখে রাখুন।"},
	"Ethics & Good Governance":          {"Match each thinker with one idea and one book. Learn the four pillars of good governance with an example from an office.", "প্রতি দার্শনিকের সঙ্গে একটি ধারণা ও একটি বই মেলান। সুশাসনের চার স্তম্ভ অফিসের উদাহরণ দিয়ে শিখুন।"},
}

// anyMethod is used for subjects an admin added later.
var anyMethod = words{"Read one topic, close the book and write down what you remember. Then check what is missing.", "একটি টপিক পড়ে বই বন্ধ করুন, যা মনে আছে লিখুন। তারপর দেখুন কী বাদ পড়েছে।"}

// writer holds what every sentence of the coach needs.
type writer struct {
	lang  string
	stats contracts.LearnerStats
	goal  contracts.Goal
}

// say picks the language, fills in the numbers and writes them with the right digits.
func (w writer) say(text words, values ...any) string {
	return digits(fmt.Sprintf(text.in(w.lang), values...), w.lang)
}

// subject returns the name in the chosen language.
func (w writer) subject(t contracts.Tally) string {
	if w.lang == "bn" && t.SubjectBn != "" {
		return t.SubjectBn
	}
	return t.Subject
}

// topic does the same for a topic.
func (w writer) topic(t contracts.Tally) string {
	if w.lang == "bn" && t.TopicBn != "" {
		return t.TopicBn
	}
	return t.Topic
}

// weakTopics returns the topics of a subject that need work, weakest first.
func (w writer) weakTopics(subject, limit int) []TopicPoint {
	out := []TopicPoint{}
	for _, t := range w.stats.Topics { // the API sorts them by accuracy
		if t.SubjectID == subject && t.Accuracy < 0.8 && len(out) < limit {
			out = append(out, TopicPoint{TopicID: t.TopicID, Name: w.topic(t), Right: t.Correct, Total: t.Total})
		}
	}
	return out
}

// names joins the names of topics, or says "mixed questions" when nothing is weak.
func (w writer) names(topics []TopicPoint) string {
	if len(topics) == 0 {
		return words{"mixed questions", "মিশ্র প্রশ্ন"}.in(w.lang)
	}
	var out []string
	for _, t := range topics {
		out = append(out, t.Name)
	}
	return strings.Join(out, ", ")
}

// Strategy builds the whole plan from the learner's numbers and goal.
func (Coach) Strategy(_ context.Context, r StrategyRequest) (Strategy, error) {
	w := writer{lang: r.Language, stats: r.Stats, goal: r.Goal}
	if w.goal.Minutes == 0 {
		w.goal.Minutes = 60
	}
	if w.goal.Score == 0 {
		w.goal.Score = 120
	}
	var out Strategy
	focus := w.stats.Subjects[:min(3, len(w.stats.Subjects))] // most marks at stake first
	if len(focus) == 0 {
		return out, errBadOutput // the service asks for more practice before it comes here
	}
	for _, s := range w.stats.Subjects {
		if s.Accuracy >= 0.7 && len(out.Strengths) < 3 {
			out.Strengths = append(out.Strengths, w.subject(s))
		}
	}
	for _, s := range focus {
		out.Weaknesses = append(out.Weaknesses, w.weakness(s))
	}
	out.Goal = w.aim()
	out.Findings = w.findings()
	out.DailyPlan = w.week(focus)
	out.ExamTactic = tactic(w.stats.Guess).in(w.lang)
	out.Headline = w.say(words{"Put your first hours into %s. It can win you the most marks.", "সবার আগে ধরুন %s। এখান থেকেই সবচেয়ে বেশি নম্বর বাড়তে পারে।"}, w.subject(focus[0]))
	out.Note = w.note(out)
	return out, nil
}

// weakness describes one subject with its numbers, its topics and how to study it.
func (w writer) weakness(s contracts.Tally) Point {
	method, known := methods[s.Subject]
	if !known {
		method = anyMethod
	}
	topics := w.weakTopics(s.SubjectID, 3)
	careless := 0.7 // the part of the misses that is answered wrong and not left empty
	if missed := s.Wrong + s.Skipped; missed > 0 {
		careless = float64(s.Wrong) / float64(missed)
	}
	gain := math.Round(float64(s.SyllabusMarks)*0.1*(1+0.5*careless)*10) / 10
	return Point{Title: w.subject(s), SubjectID: s.SubjectID, Accuracy: s.Accuracy, Marks: s.SyllabusMarks, AtStake: s.MarksAtStake, Gain: gain, Topics: topics,
		Method: method.in(w.lang),
		Detail: w.say(words{"You got %.0f%% right. Of %d marks in the real exam you would get about %.0f today. Start with: %s.", "আপনি %.0f%% ঠিক করেছেন। আসল পরীক্ষার %d নম্বরের মধ্যে আজ পেতেন প্রায় %.0f। শুরু করুন: %s।"},
			s.Accuracy*100, s.SyllabusMarks, max(float64(s.SyllabusMarks)-s.MarksAtStake, 0), w.names(topics[:min(2, len(topics))]))}
}

// aim compares the expected score with the target and the time that is left.
func (w writer) aim() GoalView {
	g := GoalView{Now: w.stats.Expected, Target: w.goal.Score, DaysLeft: w.goal.DaysLeft}
	gap := float64(g.Target) - g.Now
	switch {
	case gap <= 0:
		g.Text = w.say(words{"You are at %.0f, your target is %d. You have reached it. Keep the rhythm, or set a higher target.", "আপনি এখন %.0f নম্বরে, লক্ষ্য %d। লক্ষ্য ছুঁয়ে ফেলেছেন। ছন্দ ধরে রাখুন, বা লক্ষ্য বাড়ান।"}, g.Now, g.Target)
	case g.DaysLeft < 0:
		g.Text = w.say(words{"You are at %.0f, your target is %d: %.0f marks to go. Enter your exam date, and I will tell you how much that is per week.", "আপনি এখন %.0f নম্বরে, লক্ষ্য %d: আরও %.0f নম্বর। পরীক্ষার তারিখ দিন, তাহলে বলব প্রতি সপ্তাহে কত বাড়াতে হবে।"}, g.Now, g.Target, gap)
	case g.DaysLeft == 0:
		g.Text = w.say(words{"The exam is today. Nothing new now: answer what you know first, and leave the rest for the second round.", "আজই পরীক্ষা। এখন নতুন কিছু নয়: আগে জানা প্রশ্নের উত্তর দিন, বাকিগুলো দ্বিতীয়বারের জন্য রাখুন।"})
	case g.DaysLeft < 7:
		g.Text = w.say(words{"You are at %.0f, your target is %d, and the exam is in a few days. Start no new topics. Repeat what you know and sleep well.", "আপনি এখন %.0f নম্বরে, লক্ষ্য %d, আর পরীক্ষার মাত্র কয়েক দিন বাকি। নতুন টপিক ধরবেন না। জানা জিনিস ঝালিয়ে নিন, ভালো করে ঘুমান।"}, g.Now, g.Target)
	default:
		g.PerWeek = math.Round(gap/(float64(g.DaysLeft)/7)*10) / 10
		verdict := words{"That is realistic with steady work.", "নিয়মিত পড়লে এটি সম্ভব।"}
		if g.PerWeek > 6 {
			verdict = words{"That is very steep. Aim for the first half of it and protect the marks you already have.", "এটি খুব কঠিন। আগে অর্ধেক পথ ধরুন, আর হাতে থাকা নম্বর বাঁচান।"}
		} else if g.PerWeek > 3 {
			verdict = words{"That is hard but possible, if you do not miss days.", "কঠিন, তবে কোনো দিন বাদ না দিলে সম্ভব।"}
		}
		g.Text = w.say(words{"You are at %.0f, your target is %d, and %d days are left. You need about %.1f marks more each week. ", "আপনি এখন %.0f নম্বরে, লক্ষ্য %d, হাতে আছে %d দিন। প্রতি সপ্তাহে প্রায় %.1f নম্বর বাড়াতে হবে। "}, g.Now, g.Target, g.DaysLeft, g.PerWeek) + verdict.in(w.lang)
	}
	return g
}

// findings looks at how the learner works. What costs the most comes first.
func (w writer) findings() []Finding {
	h, g := w.stats.Habits, w.stats.Guess
	var out []Finding
	add := func(key, level string, title, value, detail, action string) {
		out = append(out, Finding{Key: key, Level: level, Title: title, Value: value, Detail: detail, Action: action})
	}
	// 1. marks taken away for wrong answers
	level := "good"
	if h.MinusMarks >= 12 {
		level = "bad"
	} else if h.MinusMarks >= 7 {
		level = "watch"
	}
	add("minus", level, words{"Negative marks", "নেগেটিভ মার্কিং"}.in(w.lang), w.say(words{"−%.0f in 200", "২০০-তে −%.0f"}, h.MinusMarks*2),
		w.say(words{"In a paper of 200 questions wrong answers would take about %.0f marks away from you.", "২০০ প্রশ্নের পরীক্ষায় ভুল উত্তরের জন্য আপনার প্রায় %.0f নম্বর কাটা যেত।"}, h.MinusMarks*2),
		map[string]words{
			"good":  {"Good control. Keep leaving out what you do not know.", "নিয়ন্ত্রণ ভালো। যা জানেন না, তা ছেড়ে দেওয়ার অভ্যাস ধরে রাখুন।"},
			"watch": {"Before each unsure answer rule out two options. If you cannot, leave it empty.", "নিশ্চিত না হলে আগে দুটি অপশন বাদ দিন। না পারলে ফাঁকা রাখুন।"},
			"bad":   {"First round: answer only what you know. Second round: only questions with two options left.", "প্রথমবার শুধু জানা প্রশ্নের উত্তর দিন। দ্বিতীয়বার শুধু সেগুলো, যেখানে দুটি অপশন বাকি।"},
		}[level].in(w.lang))
	// 2. speed
	if h.Pace > 0 {
		level, action := "good", words{"Your speed fits. Use the time that is left to check marked questions.", "গতি ঠিক আছে। হাতে থাকা সময়ে চিহ্নিত প্রশ্নগুলো মিলিয়ে নিন।"}
		switch {
		case h.Pace > 40:
			level, action = "bad", words{"Skip a question after 30 seconds and come back later. Take one commute run every second day.", "৩০ সেকেন্ডে না পারলে প্রশ্নটি ছেড়ে এগোন, পরে ফিরুন। এক দিন পর পর একটি কমিউট রান দিন।"}
		case h.Pace > 36:
			level, action = "watch", words{"You are a little too slow. Mark hard questions and move on.", "একটু ধীর। কঠিন প্রশ্ন চিহ্নিত করে এগিয়ে যান।"}
		case h.Pace < 18 && h.MinusMarks >= 7:
			level, action = "watch", words{"You are fast but lose marks by it. Read the last word of each question twice.", "আপনি দ্রুত, কিন্তু তাতে নম্বর যাচ্ছে। প্রতিটি প্রশ্নের শেষ শব্দটি দুবার পড়ুন।"}
		}
		add("pace", level, words{"Speed", "গতি"}.in(w.lang), w.say(words{"%.0f seconds", "%.0f সেকেন্ড"}, h.Pace),
			w.say(words{"You need %.0f seconds for a question. The real exam gives you 36.", "আপনি প্রতি প্রশ্নে নেন %.0f সেকেন্ড। আসল পরীক্ষায় পাবেন ৩৬।"}, h.Pace), action.in(w.lang))
	}
	// 3. answers that felt sure
	if g.SureAnswers >= 20 {
		wrong := (1 - g.SureAccuracy) * 100
		level, action := "good", words{"You know what you know. That is worth a lot in this exam.", "কোনটা জানেন আর কোনটা জানেন না, তা বোঝেন। এই পরীক্ষায় এর দাম অনেক।"}
		if wrong >= 40 {
			level, action = "bad", words{"Many facts are only half known. Repeat them with flashcards, until the answer comes before the options.", "অনেক তথ্য আধা-জানা। অপশন দেখার আগেই উত্তর মনে না আসা পর্যন্ত ফ্ল্যাশকার্ডে ঝালিয়ে নিন।"}
		} else if wrong >= 25 {
			level, action = "watch", words{"When two options look alike, say the rule or the year to yourself before you choose.", "দুটি অপশন কাছাকাছি মনে হলে বাছাইয়ের আগে নিয়ম বা সালটি মনে মনে বলুন।"}
		}
		add("sure", level, words{"Sure, but wrong", "নিশ্চিত, তবু ভুল"}.in(w.lang), w.say(words{"%.0f%%", "%.0f%%"}, wrong),
			w.say(words{"You did not mark these answers as guesses, and %.0f%% of them were wrong.", "যেসব উত্তর অনুমান বলে জানাননি, তার %.0f%% ভুল ছিল।"}, wrong), action.in(w.lang))
	}
	// 4. guesses
	if g.Advice != "" && g.Advice != "none" {
		level := map[string]string{"keep": "good", "narrow": "watch", "skip": "bad"}[g.Advice]
		add("guess", level, words{"Guessing", "অনুমান"}.in(w.lang), w.say(words{"%s marks", "%s নম্বর"}, signed(g.NetMarks)),
			w.say(words{"%d of your %d guesses were right. Together they changed your score by %s.", "আপনার %[2]dটি অনুমানের %[1]dটি ঠিক। সব মিলিয়ে নম্বর বদলেছে %[3]s।"}, g.GuessCorrect, g.Guesses, signed(g.NetMarks)), tactic(g).in(w.lang))
	}
	// 5. empty answers
	if h.SkipShare >= 0.2 {
		add("skip", "watch", words{"Left empty", "ফাঁকা রাখা"}.in(w.lang), w.say(words{"%.0f%%", "%.0f%%"}, h.SkipShare*100),
			w.say(words{"You leave %.0f of 100 questions empty. That costs nothing, but it wins nothing either.", "১০০ প্রশ্নের %.0fটি আপনি ফাঁকা রাখেন। তাতে নম্বর কাটে না, আসেও না।"}, h.SkipShare*100),
			words{"Open the set “Left empty” in the vault and learn ten of them a day.", "ভাণ্ডারের ‘ফাঁকা রাখা’ সেট খুলে প্রতিদিন দশটি শিখুন।"}.in(w.lang))
	}
	// 6. the same question missed again
	if h.Repeated > 0 {
		level := "watch"
		if h.Repeated >= 10 {
			level = "bad"
		}
		many := w.say(words{"%d questions", "%dটি প্রশ্ন"}, h.Repeated)
		if h.Repeated == 1 {
			many = words{"1 question", "১টি প্রশ্ন"}.in(w.lang)
		}
		add("repeat", level, words{"The same mistake again", "একই ভুল আবার"}.in(w.lang), many,
			w.say(words{"You missed %s in more than one exam. Nothing wins marks faster than old mistakes.", "%s একাধিক পরীক্ষায় ভুল হয়েছে। পুরোনো ভুল থেকেই সবচেয়ে দ্রুত নম্বর আসে।"}, many),
			words{"Retry the vault tomorrow and again after three days.", "কাল ভাণ্ডারটি আবার দিন, তিন দিন পর আরেকবার।"}.in(w.lang))
	}
	// 7. time ran out
	if h.TimeOuts > 0 {
		add("timeout", "watch", words{"Time ran out", "সময় শেষ"}.in(w.lang), w.say(words{"%d×", "%d বার"}, h.TimeOuts),
			w.say(words{"In %d of your last %d exams the time was over before you submitted.", "শেষ %[2]dটি পরীক্ষার %[1]dটিতে জমা দেওয়ার আগেই সময় শেষ হয়েছে।"}, h.TimeOuts, w.stats.Attempts),
			words{"Look at the clock after every 25 questions. By then 15 minutes may be gone, not more.", "প্রতি ২৫ প্রশ্ন পর ঘড়ি দেখুন। তখন পর্যন্ত ১৫ মিনিটের বেশি যাওয়া চলবে না।"}.in(w.lang))
	}
	// 8. regular work
	level, action := "good", words{"Strong rhythm. This alone puts you ahead of most applicants.", "দারুণ ছন্দ। শুধু এটুকুই আপনাকে অনেকের চেয়ে এগিয়ে রাখে।"}
	if h.ActiveDays < 4 {
		level, action = "bad", words{"Better 20 minutes every day than three hours on Friday. Fix one time, for example the ride home.", "শুক্রবারে তিন ঘণ্টার চেয়ে প্রতিদিন ২০ মিনিট ভালো। একটি সময় ঠিক করুন, যেমন বাসায় ফেরার পথ।"}
	} else if h.ActiveDays < 8 {
		level, action = "watch", words{"Try not to miss two days in a row. Ten flashcards count, too.", "পরপর দুই দিন বাদ দেবেন না। দশটি ফ্ল্যাশকার্ডও চলবে।"}
	}
	add("rhythm", level, words{"Regular work", "নিয়মিত পড়া"}.in(w.lang), w.say(words{"%d of 14 days", "১৪ দিনে %d দিন"}, h.ActiveDays),
		w.say(words{"You took an exam on %d of the last 14 days.", "গত ১৪ দিনের মধ্যে %d দিন পরীক্ষা দিয়েছেন।"}, h.ActiveDays), action.in(w.lang))

	weight := map[string]int{"bad": 0, "watch": 1, "good": 2}
	slices.SortStableFunc(out, func(a, b Finding) int { return cmp.Compare(weight[a.Level], weight[b.Level]) })
	return out
}

// signed writes marks with their sign: "+2.5", "−8" or "0".
func signed(marks float64) string {
	text := strconv.FormatFloat(math.Abs(math.Round(marks*10)/10), 'f', -1, 64)
	switch {
	case text == "0":
		return text
	case marks < 0:
		return "−" + text
	}
	return "+" + text
}

// five rounds minutes to a multiple of five, but keeps at least five.
func five(minutes float64) int { return max(int(math.Round(minutes/5))*5, 5) }

// week plans seven days. Each day fills the minutes that the learner has.
func (w writer) week(focus []contracts.Tally) []DayPlan {
	at := func(i int) contracts.Tally { return focus[i%len(focus)] } // repeats when there are fewer than three
	m := w.goal.Minutes
	mistakes := words{"Mistake Vault", "ভুলের ভাণ্ডার"}.in(w.lang)
	total := max(m, 90) // a mock and its review need more time
	review := total - 60
	return []DayPlan{
		w.learn(1, at(0), 0),
		w.learn(2, at(0), 1),
		w.learn(3, at(1), 0),
		{Day: 4, Focus: mistakes, Task: words{"No new topics today. Turn old mistakes into safe marks.", "আজ নতুন কিছু নয়। পুরোনো ভুলগুলোকে নিশ্চিত নম্বরে বদলান।"}.in(w.lang), Steps: []Step{
			{Kind: "vault", Minutes: 20, Mode: contracts.ModeVaultRetry, Text: words{"Retry 20 questions of your vault.", "ভাণ্ডারের ২০টি প্রশ্ন আবার দিন।"}.in(w.lang)},
			{Kind: "review", Minutes: five(float64(m-20) * 0.6), Text: words{"Read the explanation of each question that you missed again and write one line about it.", "আবার ভুল হওয়া প্রতিটি প্রশ্নের ব্যাখ্যা পড়ুন, এক লাইন করে লিখে রাখুন।"}.in(w.lang)},
			{Kind: "cards", Minutes: five(float64(m-20) * 0.4), Text: words{"Flashcards from your mistakes.", "নিজের ভুলগুলো থেকে ফ্ল্যাশকার্ড।"}.in(w.lang)},
		}},
		w.learn(5, at(2), 0),
		w.speed(6),
		{Day: 7, Focus: words{"Full Mock Exam", "পূর্ণাঙ্গ মডেল টেস্ট"}.in(w.lang), Task: words{"The real thing: sit at a table, no phone calls, no breaks.", "আসল পরীক্ষার মতো: টেবিলে বসুন, ফোন নয়, বিরতি নয়।"}.in(w.lang), Steps: []Step{
			{Kind: "mock", Minutes: 60, Mode: contracts.ModeFullMock, Text: words{"100 questions in one sitting.", "একটানা ১০০টি প্রশ্ন।"}.in(w.lang)},
			{Kind: "review", Minutes: review, Text: words{"Look at every wrong answer on the same day. Note three topics for next week.", "সেদিনই প্রতিটি ভুল উত্তর দেখুন। আগামী সপ্তাহের জন্য তিনটি টপিক লিখে রাখুন।"}.in(w.lang)},
		}},
	}
}

// learn is a day for one subject. part 1 takes the next weak topic, if there is one.
func (w writer) learn(day int, s contracts.Tally, part int) DayPlan {
	topics := w.weakTopics(s.SubjectID, 2)
	var topic TopicPoint
	if len(topics) > 0 {
		topic = topics[part%len(topics)]
	}
	name := topic.Name
	if name == "" {
		name = w.subject(s)
	}
	m := w.goal.Minutes
	practice := Step{Kind: "practice", Minutes: 10, Mode: contracts.ModeDailyPractice, SubjectID: s.SubjectID, TopicID: topic.TopicID,
		Text: w.say(words{"Ten questions: %s.", "দশটি প্রশ্ন: %s।"}, name)}
	cards := Step{Kind: "cards", Minutes: 5, SubjectID: s.SubjectID, Text: w.say(words{"Flashcards: %s.", "ফ্ল্যাশকার্ড: %s।"}, w.subject(s))}
	read := Step{Kind: "read", SubjectID: s.SubjectID, Text: w.say(words{"Read the basics of %s and close the book after each page.", "%s-এর মূল বিষয় পড়ুন, প্রতি পৃষ্ঠার পর বই বন্ধ করে মনে করুন।"}, name)}
	task := words{"Today only %s. One topic well is worth more than five half-read ones.", "আজ শুধু %s। আধা-পড়া পাঁচটি টপিকের চেয়ে ভালো করে পড়া একটি বেশি কাজের।"}
	if part == 1 {
		task = words{"Second day in the same subject: %s. Begin by saying aloud what you still know from yesterday.", "একই বিষয়ে দ্বিতীয় দিন: %s। শুরুতে মুখে বলুন, গতকালের কী কী মনে আছে।"}
	}
	steps := []Step{read, practice, cards}
	if m >= 45 { // enough time to look at old mistakes, too
		cards.Minutes = five(float64(m) * 0.15)
		vault := Step{Kind: "vault", Minutes: five(float64(m) * 0.2), Mode: contracts.ModeVaultRetry, SubjectID: s.SubjectID, Text: w.say(words{"Retry your mistakes in %s.", "%s-এর ভুলগুলো আবার দিন।"}, w.subject(s))}
		steps = []Step{read, practice, cards, vault}
	}
	rest := m
	for _, x := range steps[1:] {
		rest -= x.Minutes
	}
	steps[0].Minutes = max(rest, 5)
	return DayPlan{Day: day, Focus: w.subject(s), Topic: topic.Name, Task: w.say(task, name), Steps: steps}
}

// speed is the day for real questions under time pressure.
func (w writer) speed(day int) DayPlan {
	past := Step{Kind: "past", Minutes: 12, Mode: contracts.ModePastBCS, Text: words{"Past BCS Practice: 20 facts that real exams asked.", "আগের বিসিএস: আসল পরীক্ষায় আসা ২০টি তথ্য।"}.in(w.lang)}
	run := Step{Kind: "run", Minutes: 30, Mode: contracts.ModeQuickRun, Text: words{"One Quick Commute Run, about 35 seconds a question.", "একটি কুইক কমিউট রান, প্রতি প্রশ্নে প্রায় ৩৫ সেকেন্ড।"}.in(w.lang)}
	look := Step{Kind: "review", Minutes: 5, Text: words{"Look at every mistake once.", "প্রতিটি ভুল একবার দেখুন।"}.in(w.lang)}
	steps := []Step{past, look}
	if w.goal.Minutes >= 45 {
		look.Minutes = max(w.goal.Minutes-42, 5)
		steps = []Step{past, run, look}
	}
	return DayPlan{Day: day, Focus: words{"Real questions and speed", "আসল প্রশ্ন ও গতি"}.in(w.lang), Task: words{"Today you train the clock. Mark hard questions and come back to them.", "আজ সময়ের সঙ্গে লড়াই। কঠিন প্রশ্ন চিহ্নিত করে পরে ফিরে আসুন।"}.in(w.lang), Steps: steps}
}

// note writes a short letter: where the learner stands, the largest leak and the first step.
func (w writer) note(s Strategy) string {
	first := s.Findings[0]
	parts := []string{s.Goal.Text}
	if first.Level != "good" {
		parts = append(parts, w.say(words{"Your largest leak is “%s”: %s", "সবচেয়ে বেশি ক্ষতি হচ্ছে এখানে: ‘%s’। %s"}, first.Title, first.Detail), first.Action)
	}
	return strings.Join(append(parts, w.say(words{"In your subjects %s comes first: ten points more there bring about %.1f marks.", "বিষয়ের মধ্যে আগে %s: সেখানে ১০%% বাড়লেই আসে প্রায় %.1f নম্বর।"}, s.Weaknesses[0].Title, s.Weaknesses[0].Gain)), " ")
}

// tactic turns the Guess Coach result into one sentence.
func tactic(g contracts.GuessReport) words {
	switch g.Advice {
	case "keep":
		return words{"Your guesses earn marks. Keep guessing when you can remove at least one option.", "আপনার অনুমান নম্বর বাড়াচ্ছে। অন্তত একটি অপশন বাদ দিতে পারলে অনুমান চালিয়ে যান।"}
	case "skip":
		return words{"Your guesses cost marks. Leave a question empty unless you can remove two options.", "আপনার অনুমানে নম্বর কমছে। দুটি অপশন বাদ দিতে না পারলে প্রশ্নটি ফাঁকা রাখুন।"}
	case "narrow":
		return words{"Your guesses change your score only a little. Be choosy: guess only when two options are left.", "আপনার অনুমানে নম্বর খুব একটা বদলায় না। তাই বেছে করুন: দুটি অপশন বাকি থাকলেই কেবল অনুমান করুন।"}
	}
	return words{"One wrong answer cancels half a correct one. Guess only when you can remove two options, and tap 'I am guessing' so we can measure it.", "একটি ভুল উত্তর অর্ধেক সঠিক উত্তর কেটে নেয়। দুটি অপশন বাদ দিতে পারলে তবেই অনুমান করুন, আর ‘অনুমান করছি’ চাপুন, যাতে আমরা হিসাব রাখতে পারি।"}
}
