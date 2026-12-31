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
	"Bangla Language & Literature":      {"Make a table of writers and their works. Cover one column and test yourself. For grammar, write three examples of your own for each rule.", "লেখক ও তাঁদের সাহিত্যকর্মের একটি তালিকা তৈরি করুন। একপাশ ঢেকে নিজেকে যাচাই করুন। ব্যাকরণের প্রতিটি নিয়মের সঙ্গে নিজের তিনটি উদাহরণ লিখুন।"},
	"English Language & Literature":     {"Learn ten words a day in sentences. For literature, note the period, main works and one character for each writer.", "প্রতিদিন ১০টি শব্দ বাক্যসহ শিখুন। সাহিত্যের জন্য প্রত্যেক লেখকের যুগ, প্রধান সাহিত্যকর্ম ও একটি চরিত্রের নাম নোট করুন।"},
	"Bangladesh Affairs":                {"Study history in order: 1947, 1952, 1966, 1971. Read five articles of the constitution every day and learn their numbers.", "ইতিহাস সময় ধরে পড়ুন: ১৯৪৭, ১৯৫২, ১৯৬৬, ১৯৭১। প্রতিদিন সংবিধানের ৫টি অনুচ্ছেদ নম্বরসহ পড়ুন।"},
	"International Affairs":             {"Make a table of organisations with the year, headquarters and purpose. Read the international page of a newspaper for 15 minutes a day.", "আন্তর্জাতিক সংস্থাগুলোর প্রতিষ্ঠার সাল, সদর দপ্তর ও উদ্দেশ্য ছক করে লিখুন। প্রতিদিন ১৫ মিনিট পত্রিকার আন্তর্জাতিক পাতা পড়ুন।"},
	"Geography, Environment & Disaster": {"Study with a map next to you. Draw the main rivers and hills of Bangladesh from memory and compare.", "মানচিত্র সামনে রেখে পড়ুন। বাংলাদেশের প্রধান নদী ও পাহাড় না দেখে এঁকে মিলিয়ে নিন।"},
	"General Science":                   {"Read the science book of classes 9 and 10 chapter by chapter. Note the causes, units and definitions separately.", "নবম-দশম শ্রেণির বিজ্ঞান বইটি অধ্যায় ধরে পড়ুন। কারণ, একক ও সংজ্ঞাগুলো আলাদা করে নোট করুন।"},
	"Computer & ICT":                    {"Revise abbreviations regularly. Convert two numbers between decimal, binary and hexadecimal every day.", "গুরুত্বপূর্ণ সংক্ষিপ্ত নামের পূর্ণরূপ নিয়মিত রিভিশন দিন। প্রতিদিন দুটি সংখ্যা দশমিক, বাইনারি ও হেক্সাডেসিমালে রূপান্তর করুন।"},
	"Mathematical Reasoning":            {"Solve problems on paper. Do five problems of the same type before you move on to the next type.", "অঙ্ক খাতায় করুন। এক নিয়মের অন্তত ৫টি অঙ্ক শেষ করে পরের নিয়মে যান।"},
	"Mental Ability":                    {"Solve ten questions a day against the clock. Note the method for each one you missed.", "প্রতিদিন সময় ধরে ১০টি প্রশ্ন সমাধান করুন। যেগুলো ভুল হয়, সেগুলোর সমাধানের কৌশল নোট করুন।"},
	"Ethics & Good Governance":          {"Learn each philosopher together with one theory and one book. Study the elements of good governance with real examples.", "প্রত্যেক দার্শনিকের একটি মতবাদ ও একটি বইয়ের নাম একসঙ্গে পড়ুন। সুশাসনের উপাদানগুলো বাস্তব উদাহরণসহ পড়ুন।"},
}

// anyMethod is used for subjects an admin added later.
var anyMethod = words{"Read one topic, close the book and write down what you remember. Then check what you missed.", "একটি টপিক পড়ে বই বন্ধ করুন এবং যা মনে আছে লিখুন। তারপর মিলিয়ে দেখুন কী বাদ পড়েছে।"}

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
		return words{"mixed questions", "সব টপিক মিলিয়ে"}.in(w.lang)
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
	out.Headline = w.say(words{"Start with %s. This is where you can gain the most marks.", "%s দিয়ে শুরু করুন। এই বিষয়ে আপনার সবচেয়ে বেশি নম্বর বাড়ানোর সুযোগ আছে।"}, w.subject(focus[0]))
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
		Detail: w.say(words{"You answered %.0f%% correctly. This subject has %d marks in the exam, and you would score about %.0f today. Study these first: %s.", "আপনার সঠিক উত্তরের হার %.0f%%। পরীক্ষায় এই বিষয়ে %d নম্বর থাকে, আজ পরীক্ষা হলে আপনি পেতেন প্রায় %.0f। আগে পড়ুন: %s।"},
			s.Accuracy*100, s.SyllabusMarks, max(float64(s.SyllabusMarks)-s.MarksAtStake, 0), w.names(topics[:min(2, len(topics))]))}
}

// aim compares the expected score with the target and the time that is left.
func (w writer) aim() GoalView {
	g := GoalView{Now: w.stats.Expected, Target: w.goal.Score, DaysLeft: w.goal.DaysLeft}
	gap := float64(g.Target) - g.Now
	switch {
	case gap <= 0:
		g.Text = w.say(words{"Your expected score is %.0f and your target is %d. You have reached your target. Keep practising, or set a higher target.", "আপনার সম্ভাব্য স্কোর %.0f, টার্গেট %d। আপনি টার্গেটে পৌঁছে গেছেন। নিয়মিত প্র্যাকটিস চালিয়ে যান অথবা টার্গেট বাড়িয়ে নিন।"}, g.Now, g.Target)
	case g.DaysLeft < 0:
		g.Text = w.say(words{"Your expected score is %.0f and your target is %d, so you need %.0f more marks. Add your exam date to see how much to improve each week.", "আপনার সম্ভাব্য স্কোর %.0f, টার্গেট %d। আরও %.0f নম্বর দরকার। প্রতি সপ্তাহে কত নম্বর বাড়াতে হবে তা জানতে পরীক্ষার তারিখ দিন।"}, g.Now, g.Target, gap)
	case g.DaysLeft == 0:
		g.Text = w.say(words{"Your exam is today. Answer the questions you are sure about first and come back to the others later. Good luck!", "আজ আপনার পরীক্ষা। আগে নিশ্চিত প্রশ্নগুলোর উত্তর দিন, বাকিগুলো পরে দেখুন। আপনার জন্য শুভকামনা!"})
	case g.DaysLeft < 7:
		g.Text = w.say(words{"Your expected score is %.0f, your target is %d, and the exam is in a few days. Do not start new topics now. Revise what you have studied and get enough sleep.", "আপনার সম্ভাব্য স্কোর %.0f, টার্গেট %d। পরীক্ষার আর মাত্র কয়েক দিন বাকি। এখন নতুন টপিক শুরু না করে আগের পড়া রিভিশন দিন এবং পর্যাপ্ত ঘুমান।"}, g.Now, g.Target)
	default:
		g.PerWeek = math.Round(gap/(float64(g.DaysLeft)/7)*10) / 10
		verdict := words{"You can reach this with regular study.", "নিয়মিত পড়াশোনা করলে এই টার্গেট পূরণ করা সম্ভব।"}
		if g.PerWeek > 6 {
			verdict = words{"This is a steep target for the time left. Aim for half of it first and avoid losing marks to wrong answers.", "বাকি সময়ে এই টার্গেট পূরণ করা বেশ কঠিন। আগে অর্ধেক পূরণ করার চেষ্টা করুন এবং ভুল উত্তরে নম্বর হারানো কমান।"}
		} else if g.PerWeek > 3 {
			verdict = words{"It is difficult but possible if you study every day.", "কঠিন, তবে প্রতিদিন পড়াশোনা করলে সম্ভব।"}
		}
		g.Text = w.say(words{"Your expected score is %.0f, your target is %d, and %d days are left. You need to improve by about %.1f marks a week. ", "আপনার সম্ভাব্য স্কোর %.0f, টার্গেট %d, হাতে আছে %d দিন। প্রতি সপ্তাহে প্রায় %.1f নম্বর বাড়াতে হবে। "}, g.Now, g.Target, g.DaysLeft, g.PerWeek) + verdict.in(w.lang)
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
	add("minus", level, words{"Negative marking", "নেগেটিভ মার্কিং"}.in(w.lang), w.say(words{"−%.0f in 200", "২০০-তে −%.0f"}, h.MinusMarks*2),
		w.say(words{"In a 200-question exam you would lose about %.0f marks for wrong answers.", "২০০ প্রশ্নের পরীক্ষায় ভুল উত্তরের জন্য আপনার প্রায় %.0f নম্বর কাটা যাবে।"}, h.MinusMarks*2),
		map[string]words{
			"good":  {"You lose few marks here. Keep skipping the questions you do not know.", "আপনার নেগেটিভ মার্কিং কম। যে প্রশ্ন জানেন না, সেটি স্কিপ করার অভ্যাস ধরে রাখুন।"},
			"watch": {"When you are not sure, rule out at least two options before you answer. Otherwise skip the question.", "নিশ্চিত না হলে অন্তত দুটি অপশন বাদ দিয়ে উত্তর দিন। বাদ দিতে না পারলে স্কিপ করুন।"},
			"bad":   {"First answer only the questions you know. After that, answer the ones where you can rule out two options.", "প্রথমে শুধু জানা প্রশ্নগুলোর উত্তর দিন। এরপর যেগুলোতে দুটি অপশন বাদ দিতে পারেন, সেগুলোর উত্তর দিন।"},
		}[level].in(w.lang))
	// 2. speed
	if h.Pace > 0 {
		level, action := "good", words{"Your speed is good. Use the remaining time to check the questions you marked for review.", "আপনার গতি ঠিক আছে। বাকি সময়ে রিভিউতে রাখা প্রশ্নগুলো আবার দেখুন।"}
		switch {
		case h.Pace > 40:
			level, action = "bad", words{"If a question takes more than 30 seconds, skip it and come back later. Take a Quick Commute Run every other day.", "কোনো প্রশ্নে ৩০ সেকেন্ডের বেশি লাগলে পরের প্রশ্নে যান, সেটি শেষে দেখুন। একদিন পরপর একটি Quick Commute Run দিন।"}
		case h.Pace > 36:
			level, action = "watch", words{"You are slightly slow. Mark difficult questions for review and go on.", "আপনার গতি কিছুটা কম। কঠিন প্রশ্ন রিভিউতে রেখে পরের প্রশ্নে যান।"}
		case h.Pace < 18 && h.MinusMarks >= 7:
			level, action = "watch", words{"You answer fast, but you lose marks because of it. Read each question to the end before you answer.", "আপনি দ্রুত উত্তর দেন, তবে তাড়াহুড়োয় নম্বর হারাচ্ছেন। প্রশ্নটি শেষ পর্যন্ত পড়ে উত্তর দিন।"}
		}
		add("pace", level, words{"Speed", "গতি"}.in(w.lang), w.say(words{"%.0f seconds", "%.0f সেকেন্ড"}, h.Pace),
			w.say(words{"You take %.0f seconds for a question on average. In the real exam you get 36.", "প্রতি প্রশ্নে আপনার গড়ে %.0f সেকেন্ড লাগে। আসল পরীক্ষায় সময় পাবেন ৩৬ সেকেন্ড।"}, h.Pace), action.in(w.lang))
	}
	// 3. answers that felt sure
	if g.SureAnswers >= 20 {
		wrong := (1 - g.SureAccuracy) * 100
		level, action := "good", words{"When you are sure of an answer, you are usually right. Keep it up.", "যে উত্তরে আপনি নিশ্চিত থাকেন, সেটি সাধারণত সঠিক হয়। এভাবেই চালিয়ে যান।"}
		if wrong >= 40 {
			level, action = "bad", words{"You remember many facts only partly. Revise them with flashcards until you can recall the answer without the options.", "অনেক তথ্য আপনার পুরোপুরি মনে নেই। অপশন না দেখে উত্তর বলতে পারা পর্যন্ত ফ্ল্যাশকার্ডে রিভিশন দিন।"}
		} else if wrong >= 25 {
			level, action = "watch", words{"When two options look similar, recall the rule or the year before you answer.", "দুটি অপশন কাছাকাছি মনে হলে আগে নিয়ম বা সালটি মনে করে নিন, তারপর উত্তর দিন।"}
		}
		add("sure", level, words{"Sure but wrong", "নিশ্চিত হয়েও ভুল"}.in(w.lang), w.say(words{"%.0f%%", "%.0f%%"}, wrong),
			w.say(words{"You were sure about these answers, but %.0f%% of them were wrong.", "যেসব উত্তরে আপনি নিশ্চিত ছিলেন, তার %.0f%% ভুল হয়েছে।"}, wrong), action.in(w.lang))
	}
	// 4. guesses
	if g.Advice != "" && g.Advice != "none" {
		level := map[string]string{"keep": "good", "narrow": "watch", "skip": "bad"}[g.Advice]
		add("guess", level, words{"Guessing", "আন্দাজে উত্তর"}.in(w.lang), w.say(words{"%s marks", "%s নম্বর"}, signed(g.NetMarks)),
			w.say(words{"%d of your %d guesses were correct. In total they changed your score by %s marks.", "আন্দাজে দেওয়া %[2]dটি উত্তরের মধ্যে %[1]dটি সঠিক হয়েছে। এতে সব মিলিয়ে আপনার লাভ-ক্ষতি %[3]s নম্বর।"}, g.GuessCorrect, g.Guesses, signed(g.NetMarks)), tactic(g).in(w.lang))
	}
	// 5. empty answers
	if h.SkipShare >= 0.2 {
		add("skip", "watch", words{"Skipped questions", "স্কিপ করা প্রশ্ন"}.in(w.lang), w.say(words{"%.0f%%", "%.0f%%"}, h.SkipShare*100),
			w.say(words{"You skip %.0f out of 100 questions. You do not lose marks for them, but you do not gain any either.", "আপনি ১০০টির মধ্যে %.0fটি প্রশ্ন স্কিপ করেন। এতে নম্বর কাটা যায় না, তবে নম্বর বাড়েও না।"}, h.SkipShare*100),
			words{"Open the set “Skipped” in your Mistake Vault and study ten questions a day.", "Mistake Vault-এর “স্কিপ করা” সেট থেকে প্রতিদিন ১০টি করে প্রশ্ন পড়ুন।"}.in(w.lang))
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
		add("repeat", level, words{"Repeated mistakes", "বারবার একই ভুল"}.in(w.lang), many,
			w.say(words{"You got %s wrong in more than one exam. Fixing these is the quickest way to raise your score.", "%s আপনি একাধিক পরীক্ষায় ভুল করেছেন। এগুলো ঠিক করতে পারলে সবচেয়ে দ্রুত নম্বর বাড়বে।"}, many),
			words{"Take a Mistake Vault exam tomorrow, and another one three days later.", "আগামীকাল Mistake Vault থেকে একটি পরীক্ষা দিন এবং তিন দিন পর আরেকটি দিন।"}.in(w.lang))
	}
	// 7. time ran out
	if h.TimeOuts > 0 {
		add("timeout", "watch", words{"Time ran out", "সময় শেষ হয়ে যাওয়া"}.in(w.lang), w.say(words{"%d×", "%d বার"}, h.TimeOuts),
			w.say(words{"In %d of your last %d exams the time was over before you submitted.", "শেষ %[2]dটি পরীক্ষার মধ্যে %[1]dটিতে সাবমিট করার আগেই সময় শেষ হয়ে গেছে।"}, h.TimeOuts, w.stats.Attempts),
			words{"Check the time after every 25 questions. You should not use more than 15 minutes for them.", "প্রতি ২৫টি প্রশ্নের পর সময় দেখুন। এর জন্য ১৫ মিনিটের বেশি সময় নেবেন না।"}.in(w.lang))
	}
	// 8. regular work
	level, action := "good", words{"You practise very regularly. Keep going like this until the exam.", "আপনি খুব নিয়মিত প্র্যাকটিস করছেন। পরীক্ষা পর্যন্ত এভাবেই চালিয়ে যান।"}
	if h.ActiveDays < 4 {
		level, action = "bad", words{"Twenty minutes every day helps more than three hours once a week. Fix a time for it, such as your ride home.", "সপ্তাহে একদিন তিন ঘণ্টার চেয়ে প্রতিদিন ২০ মিনিট পড়া বেশি কার্যকর। একটি নির্দিষ্ট সময় ঠিক করুন, যেমন অফিস থেকে ফেরার পথে।"}
	} else if h.ActiveDays < 8 {
		level, action = "watch", words{"Try not to miss two days in a row. On busy days, revise ten flashcards.", "পরপর দুদিন বাদ দেবেন না। ব্যস্ত দিনে অন্তত ১০টি ফ্ল্যাশকার্ড রিভিশন দিন।"}
	}
	add("rhythm", level, words{"Regular practice", "নিয়মিত প্র্যাকটিস"}.in(w.lang), w.say(words{"%d of 14 days", "১৪ দিনে %d দিন"}, h.ActiveDays),
		w.say(words{"You took an exam on %d of the last 14 days.", "গত ১৪ দিনের মধ্যে আপনি %d দিন পরীক্ষা দিয়েছেন।"}, h.ActiveDays), action.in(w.lang))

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
	mistakes := words{"Mistake Vault", "Mistake Vault-এর প্রশ্ন"}.in(w.lang)
	total := max(m, 90) // a mock and its review need more time
	review := total - 60
	return []DayPlan{
		w.learn(1, at(0), 0),
		w.learn(2, at(0), 1),
		w.learn(3, at(1), 0),
		{Day: 4, Focus: mistakes, Task: words{"No new topics today. Revise the questions you got wrong before.", "আজ নতুন কোনো টপিক নয়। আগের ভুল প্রশ্নগুলো রিভিশন দিন।"}.in(w.lang), Steps: []Step{
			{Kind: "vault", Minutes: 20, Mode: contracts.ModeVaultRetry, Text: words{"Take an exam with 20 questions from your Mistake Vault.", "Mistake Vault-এর ২০টি প্রশ্ন দিয়ে পরীক্ষা দিন।"}.in(w.lang)},
			{Kind: "review", Minutes: five(float64(m-20) * 0.6), Text: words{"Read the explanations of the questions you missed again and write a short note for each.", "আবার ভুল হওয়া প্রশ্নগুলোর ব্যাখ্যা পড়ুন এবং ছোট করে নোট রাখুন।"}.in(w.lang)},
			{Kind: "cards", Minutes: five(float64(m-20) * 0.4), Text: words{"Revise your mistakes with flashcards.", "ভুল প্রশ্নগুলো ফ্ল্যাশকার্ডে রিভিশন দিন।"}.in(w.lang)},
		}},
		w.learn(5, at(2), 0),
		w.speed(6),
		{Day: 7, Focus: words{"Full Mock Exam", "Full Mock Exam"}.in(w.lang), Task: words{"Take a full exam today. Keep your phone on silent and do not take a break.", "আজ একটি পূর্ণাঙ্গ মডেল টেস্ট দিন। ফোন সাইলেন্ট রাখুন এবং মাঝখানে বিরতি নেবেন না।"}.in(w.lang), Steps: []Step{
			{Kind: "mock", Minutes: 60, Mode: contracts.ModeFullMock, Text: words{"Take the Full Mock Exam with 100 questions.", "১০০টি প্রশ্নের Full Mock Exam দিন।"}.in(w.lang)},
			{Kind: "review", Minutes: review, Text: words{"Read the explanations of all wrong answers on the same day. Choose three topics to study next week.", "একই দিনে সব ভুল উত্তরের ব্যাখ্যা পড়ুন। আগামী সপ্তাহে পড়ার জন্য তিনটি টপিক ঠিক করুন।"}.in(w.lang)},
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
		Text: w.say(words{"Practise questions on %s.", "%s নিয়ে কিছু প্রশ্নের উত্তর দিন।"}, name)}
	cards := Step{Kind: "cards", Minutes: 5, SubjectID: s.SubjectID, Text: w.say(words{"Flashcards: %s.", "ফ্ল্যাশকার্ডে %s ঝালিয়ে নিন।"}, w.subject(s))}
	read := Step{Kind: "read", SubjectID: s.SubjectID, TopicID: topic.TopicID, Text: w.say(words{"Study the main points of %s. After each page, close the book and recall them.", "%s থেকে গুরুত্বপূর্ণ বিষয়গুলো পড়ুন। প্রতি পৃষ্ঠা শেষে বই বন্ধ করে মনে করার চেষ্টা করুন।"}, name)}
	task := words{"Study only %s today. It is better to finish one topic well than to start five.", "আজ শুধু %s পড়ুন। একসঙ্গে অনেক টপিক শুরু না করে একটি টপিক ভালোভাবে শেষ করুন।"}
	if part == 1 {
		task = words{"This is your second day with the same subject: %s. First recall what you studied yesterday.", "একই বিষয়ের দ্বিতীয় দিন: %s। শুরুতে গতকালের পড়াটা একবার মনে করে নিন।"}
	}
	steps := []Step{read, practice, cards}
	if m >= 45 { // enough time to look at old mistakes, too
		cards.Minutes = five(float64(m) * 0.15)
		vault := Step{Kind: "vault", Minutes: five(float64(m) * 0.2), Mode: contracts.ModeVaultRetry, SubjectID: s.SubjectID, Text: w.say(words{"Retry the questions you missed in %s.", "%s থেকে যেসব প্রশ্নে ভুল হয়েছিল, সেগুলো আবার চেষ্টা করুন।"}, w.subject(s))}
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
	past := Step{Kind: "past", Minutes: 12, Mode: contracts.ModePastBCS, Text: words{"Take a past BCS set with 20 questions.", "বিগত বিসিএসের ২০টি প্রশ্নের একটি সেট দিন।"}.in(w.lang)}
	run := Step{Kind: "run", Minutes: 30, Mode: contracts.ModeQuickRun, Text: words{"Take a Quick Commute Run. Spend about 35 seconds on each question.", "একটি Quick Commute Run দিন। প্রতি প্রশ্নে প্রায় ৩৫ সেকেন্ড সময় নিন।"}.in(w.lang)}
	look := Step{Kind: "review", Minutes: 5, Text: words{"Read the explanations of the questions you missed.", "ভুল প্রশ্নগুলোর ব্যাখ্যা পড়ুন।"}.in(w.lang)}
	steps := []Step{past, look}
	if w.goal.Minutes >= 45 {
		look.Minutes = max(w.goal.Minutes-42, 5)
		steps = []Step{past, run, look}
	}
	return DayPlan{Day: day, Focus: words{"Past questions and speed", "বিগত প্রশ্ন ও গতি"}.in(w.lang), Task: words{"Practise against the clock today. Mark difficult questions for review and answer them at the end.", "আজ সময় ধরে প্র্যাকটিস করুন। কঠিন প্রশ্নগুলো রিভিউতে রেখে শেষে উত্তর দিন।"}.in(w.lang), Steps: steps}
}

// note writes a short letter: where the learner stands, the largest leak and the first step.
func (w writer) note(s Strategy) string {
	first := s.Findings[0]
	parts := []string{s.Goal.Text}
	if first.Level != "good" {
		parts = append(parts, w.say(words{"You lose the most marks through “%s”. %s", "আপনার সবচেয়ে বেশি নম্বর কমছে “%s”-এর কারণে। %s"}, first.Title, first.Detail), first.Action)
	}
	return strings.Join(append(parts, w.say(words{"Study %s first. If you improve by 10%% there, you gain about %.1f marks.", "সবার আগে %s পড়ুন। সেখানে ১০%% উন্নতি করলে প্রায় %.1f নম্বর বাড়বে।"}, s.Weaknesses[0].Title, s.Weaknesses[0].Gain)), " ")
}

// tactic turns the Guess Coach result into one sentence.
func tactic(g contracts.GuessReport) words {
	switch g.Advice {
	case "keep":
		return words{"Your guesses raise your score. You can keep guessing when you can rule out at least one option.", "আন্দাজে উত্তর দিয়ে আপনার নম্বর বাড়ছে। অন্তত একটি অপশন বাদ দিতে পারলে উত্তর দিতে পারেন।"}
	case "skip":
		return words{"Your guesses lower your score. Skip the question unless you can rule out two options.", "আন্দাজে উত্তর দিয়ে আপনার নম্বর কমছে। অন্তত দুটি অপশন বাদ দিতে না পারলে প্রশ্নটি স্কিপ করুন।"}
	case "narrow":
		return words{"Your guesses hardly change your score. Answer only when you have ruled out two options.", "আন্দাজে উত্তর দিয়ে আপনার নম্বর তেমন বদলাচ্ছে না। দুটি অপশন বাদ দিতে পারলে তবেই উত্তর দিন।"}
	}
	return words{"Two wrong answers cancel one correct answer. Guess only when you can rule out two options, and tap “I'm guessing” so that we can show you how your guesses work out.", "দুটি ভুল উত্তরে একটি সঠিক উত্তরের নম্বর চলে যায়। দুটি অপশন বাদ দিতে পারলে তবেই আন্দাজে উত্তর দিন এবং “আন্দাজে দিচ্ছি” বাটনে চাপুন। তাহলে আন্দাজে আপনার লাভ হচ্ছে নাকি ক্ষতি, তা দেখাতে পারব।"}
}
