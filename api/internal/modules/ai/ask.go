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
	day.Answer = w.say(words{"Your plan is based on %d minutes of study a day. You can change this under “Your target”. ", "আপনার প্ল্যানটি দিনে %d মিনিট পড়ার হিসাবে তৈরি। “আপনার টার্গেট” অংশ থেকে সময় পরিবর্তন করতে পারবেন। "}, max(w.goal.Minutes, 15)) + day.Answer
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
	{[]string{"speed", "slow", "fast", "time", "minute", "টাইম", "সময়", "গতি", "ধীর", "দ্রুত"}, func(_ writer, s Strategy) Reply {
		return Reply{Answer: tell(find(s, "timeout", "pace")), Mode: contracts.ModeQuickRun}
	}},
	{[]string{"past", "previous", "old question", "আগের", "বিগত"}, func(w writer, s Strategy) Reply {
		return Reply{Mode: contracts.ModePastBCS, Answer: w.say(words{"Past questions show which topics come up again and again. Take a set of 20 questions first, then read the explanations of the ones you missed. Start with %s, because you can gain the most marks there.", "বিগত বছরের প্রশ্ন দেখলে বোঝা যায়, কোন টপিক থেকে বারবার প্রশ্ন আসে। আগে ২০টি প্রশ্নের একটি সেট দিন, তারপর ভুলগুলোর ব্যাখ্যা পড়ুন। %s দিয়ে শুরু করুন, কারণ এই বিষয়ে সবচেয়ে বেশি নম্বর বাড়ানোর সুযোগ আছে।"}, s.Weaknesses[0].Title)}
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
		return Reply{Mode: "cards", Answer: f.Detail + " " + words{"It is normal to forget what you have read. Revise with flashcards: they come back after 1, 2, 4, 8 and 16 days, which helps you remember for longer.", "পড়া ভুলে যাওয়া স্বাভাবিক। ফ্ল্যাশকার্ডে রিভিশন দিন। কার্ডগুলো ১, ২, ৪, ৮ ও ১৬ দিন পর আবার আসে, তাই পড়া অনেক দিন মনে থাকে।"}.in(w.lang)}
	}},
	{[]string{"afraid", "stress", "nervous", "fail", "motivat", "ভয়", "টেনশন", "হতাশ", "ফেল", "পারব"}, func(w writer, s Strategy) Reply {
		return Reply{Mode: "cards", Answer: words{"Most candidates feel nervous before this exam. Do not try to study everything at once. Revise ten flashcards now and take a short break.", "বিসিএস পরীক্ষার আগে প্রায় সব পরীক্ষার্থীরই টেনশন হয়। সবকিছু একসঙ্গে পড়ার চেষ্টা করবেন না। এখন ১০টি ফ্ল্যাশকার্ড রিভিশন দিন, তারপর একটু বিরতি নিন।"}.in(w.lang) + " " + s.Goal.Text}
	}},
	{[]string{"weak", "subject", "which", "দুর্বল", "বিষয়", "কোন"}, func(w writer, s Strategy) Reply {
		x := s.Weaknesses[0]
		return Reply{Mode: contracts.ModeDailyPractice, SubjectID: x.SubjectID, Answer: x.Title + ": " + x.Detail + " " + w.say(words{"If you improve by 10%% here, you gain about %.1f marks.", "এই বিষয়ে ১০%% উন্নতি করলে প্রায় %.1f নম্বর বাড়বে।"}, x.Gain)}
	}},
	{[]string{"target", "goal", "score", "mark", "improve", "pass", "টার্গেট", "লক্ষ্য", "নম্বর", "স্কোর", "বাড়", "পাস"}, func(_ writer, s Strategy) Reply {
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
