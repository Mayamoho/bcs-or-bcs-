package ai

import (
	"context"
	"strings"

	"github.com/Mayamoho/bcs-or-bcs-/api/internal/contracts"
)

// The built-in coach understands a typed question by its key words. It answers with the
// learner's own numbers, so the answer is personal also without an AI service.

// intent is one kind of question.
type intent struct {
	keys  []string
	reply func(w writer, s Strategy) Reply
}

// find returns the finding with this key, or the most important one.
func find(s Strategy, keys ...string) Finding {
	for _, k := range keys {
		for _, f := range s.Findings {
			if f.Key == k {
				return f
			}
		}
	}
	return s.Findings[0]
}

// tell joins what we see and what to do.
func tell(f Finding) string { return f.Detail + " " + f.Action }

// routine answers a learner with little time: what fits into the minutes of a day.
func routine(w writer, s Strategy) Reply {
	day := dayReply(s.DailyPlan[0])
	day.Answer = w.say(words{"Your plan is made for %d minutes a day. You can change this number under “Your goal”. ", "আপনার পরিকল্পনা দিনে %d মিনিট ধরে তৈরি। ‘আপনার লক্ষ্য’ অংশে সংখ্যাটি বদলাতে পারেন। "}, max(w.goal.Minutes, 15)) + day.Answer
	return day
}

// intents are tried from top to bottom. The first key word that appears decides.
var intents = []intent{
	{[]string{"guess", "অনুমান", "আন্দাজ"}, func(_ writer, s Strategy) Reply {
		return Reply{Answer: tell(find(s, "guess", "minus")) + " " + s.ExamTactic}
	}},
	{[]string{"negative", "minus", "নেগেটিভ", "কাটা", "কাটে"}, func(_ writer, s Strategy) Reply {
		return Reply{Answer: tell(find(s, "minus")), Mode: contracts.ModeDailyPractice}
	}},
	{[]string{"hour", "a day", "every day", "busy", "my job", "office", "routine", "schedule", "ঘণ্টা", "ঘন্টা", "চাকরি", "অফিস", "রুটিন", "ব্যস্ত", "দিনে কত", "প্রতিদিন"}, routine},
	{[]string{"speed", "slow", "fast", "time", "minute", "সময়", "গতি", "ধীর", "দ্রুত"}, func(_ writer, s Strategy) Reply {
		return Reply{Answer: tell(find(s, "timeout", "pace")), Mode: contracts.ModeQuickRun}
	}},
	{[]string{"past", "previous", "old question", "আগের", "বিগত"}, func(w writer, s Strategy) Reply {
		return Reply{Mode: contracts.ModePastBCS, Answer: w.say(words{"Past questions show what the examiners like. Take one set of 20, then look at every fact you missed. Begin with %s, because you can win the most marks there.", "আগের প্রশ্ন দেখায়, পরীক্ষক কী পছন্দ করেন। ২০টির একটি সেট দিন, তারপর প্রতিটি ভুল তথ্য দেখুন। শুরু করুন %s দিয়ে, কারণ সেখানেই সবচেয়ে বেশি নম্বর বাড়তে পারে।"}, s.Weaknesses[0].Title)}
	}},
	{[]string{"book", "read", "বই", "পড়ব", "পড়বো"}, func(_ writer, s Strategy) Reply {
		x := s.Weaknesses[0]
		return Reply{Answer: x.Detail + " " + x.Method, SubjectID: x.SubjectID, Mode: contracts.ModeDailyPractice}
	}},
	{[]string{"today", "tonight", "now", "আজ", "এখন", "রাতে"}, func(_ writer, s Strategy) Reply {
		return dayReply(s.DailyPlan[0])
	}},
	{[]string{"forget", "remember", "memor", "ভুলে", "মনে"}, func(w writer, s Strategy) Reply {
		f := find(s, "repeat", "sure")
		return Reply{Mode: "cards", Answer: f.Detail + " " + words{"Forgetting is normal. A card that comes back after 1, 2, 4, 8 and 16 days stays in your head.", "ভুলে যাওয়া স্বাভাবিক। ১, ২, ৪, ৮ ও ১৬ দিন পর ফিরে আসা কার্ড মাথায় থেকে যায়।"}.in(w.lang)}
	}},
	{[]string{"afraid", "stress", "nervous", "fail", "motivat", "ভয়", "টেনশন", "হতাশ", "ফেল", "পারব"}, func(w writer, s Strategy) Reply {
		return Reply{Mode: "cards", Answer: words{"Almost everybody who sits this exam is nervous. Small steps help more than big plans: ten cards now, then a short break.", "এই পরীক্ষায় প্রায় সবারই ভয় লাগে। বড় পরিকল্পনার চেয়ে ছোট পদক্ষেপ বেশি কাজে দেয়: এখন দশটি কার্ড, তারপর একটু বিরতি।"}.in(w.lang) + " " + s.Goal.Text}
	}},
	{[]string{"weak", "subject", "which", "দুর্বল", "বিষয়", "কোন"}, func(w writer, s Strategy) Reply {
		x := s.Weaknesses[0]
		return Reply{Mode: contracts.ModeDailyPractice, SubjectID: x.SubjectID, Answer: x.Title + ": " + x.Detail + " " + w.say(words{"Ten points more here bring about %.1f marks.", "এখানে ১০%% বাড়লে আসে প্রায় %.1f নম্বর।"}, x.Gain)}
	}},
	{[]string{"target", "goal", "score", "mark", "improve", "pass", "লক্ষ্য", "নম্বর", "স্কোর", "বাড়", "পাস"}, func(_ writer, s Strategy) Reply {
		x := s.Weaknesses[0]
		return Reply{Answer: s.Note, Mode: contracts.ModeDailyPractice, SubjectID: x.SubjectID}
	}},
}

// dayReply reads a study day aloud.
func dayReply(d DayPlan) Reply {
	parts, out := []string{d.Task}, Reply{}
	for _, step := range d.Steps {
		parts = append(parts, step.Text)
		if out.Mode == "" && step.Mode != "" {
			out.Mode, out.SubjectID = step.Mode, step.SubjectID
		}
	}
	out.Answer = strings.Join(parts, " ")
	return out
}

// Ask answers a typed question with the learner's own numbers.
func (c Coach) Ask(ctx context.Context, r AskRequest) (Reply, error) {
	s, err := c.Strategy(ctx, r.StrategyRequest)
	if err != nil {
		return Reply{}, err
	}
	w := writer{lang: r.Language, stats: r.Stats, goal: r.Goal}
	question := strings.ToLower(r.Question)
	for _, x := range intents {
		for _, key := range x.keys {
			if strings.Contains(question, key) {
				return x.reply(w, s), nil
			}
		}
	}
	return Reply{Answer: s.Note, Mode: contracts.ModeDailyPractice, SubjectID: s.Weaknesses[0].SubjectID}, nil
}
