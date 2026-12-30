package ai

import (
	"context"
	"fmt"
	"strings"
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
		words{"Take a word you use every day, such as 'বিদ্যালয়', and break it into বিদ্যা + আলয়. The rule is easy to see in a familiar word.", "প্রতিদিন ব্যবহার করেন এমন একটি শব্দ নিন, যেমন ‘বিদ্যালয়’। শব্দটি ভাঙলে হয় বিদ্যা + আলয়। পরিচিত শব্দ দিয়ে শিখলে নিয়ম সহজে মনে থাকে।"},
		words{"Write the rule in your notebook with an example of your own.", "নিয়মটি নিজের একটি উদাহরণসহ খাতায় লিখে রাখুন।"}},
	"English Language & Literature": {
		words{"Use the word in a sentence about your day, for example 'I go to work by bus.' It is easier to remember a word in a sentence.", "শব্দটি দিয়ে নিজের একটি বাক্য তৈরি করুন, যেমন ‘I go to work by bus.’ বাক্যের মধ্যে শিখলে শব্দ ও নিয়ম দুটিই মনে থাকে।"},
		words{"Learn the word in a short sentence instead of on its own.", "শব্দটি আলাদা করে মুখস্থ না করে ছোট একটি বাক্যের সঙ্গে শিখুন।"}},
	"Bangladesh Affairs": {
		words{"Connect the fact with something you have seen, such as a banknote, a monument or a road name.", "তথ্যটি পরিচিত কিছুর সঙ্গে মিলিয়ে নিন, যেমন টাকার নোটের ছবি, স্মৃতিসৌধ বা কোনো রাস্তার নাম।"},
		words{"Place the fact on a timeline: before 1947, 1947 to 1971, or after 1971.", "তথ্যটি কোন সময়ের তা মিলিয়ে নিন: ১৯৪৭-এর আগে, ১৯৪৭ থেকে ১৯৭১, নাকি ১৯৭১-এর পরে।"}},
	"International Affairs": {
		words{"For every organisation learn three things together: its members, its purpose and the city of its headquarters.", "যেকোনো আন্তর্জাতিক সংস্থার তিনটি বিষয় একসঙ্গে পড়ুন: সদস্য দেশ, উদ্দেশ্য ও সদর দপ্তর।"},
		words{"Write the organisation, the year and the city in one line.", "সংস্থার নাম, প্রতিষ্ঠার সাল ও সদর দপ্তর এক লাইনে লিখে রাখুন।"}},
	"Geography, Environment & Disaster": {
		words{"Think of the map of Bangladesh: hills in the south-east, the Bay of Bengal in the south and the big rivers in the middle.", "বাংলাদেশের মানচিত্রটি মনে করুন: দক্ষিণ-পূর্বে পাহাড়, দক্ষিণে বঙ্গোপসাগর আর মাঝখান দিয়ে বড় নদীগুলো।"},
		words{"Find the place on a map once. That is easier to remember than a list of names.", "জায়গাটি একবার মানচিত্রে খুঁজে দেখুন। তালিকা মুখস্থ করার চেয়ে এভাবে সহজে মনে থাকে।"}},
	"General Science": {
		words{"Look for an example in your kitchen. Boiling water, salt in water and a pressure cooker explain many topics of science.", "রান্নাঘর থেকে উদাহরণ নিন। পানি ফোটানো, পানিতে লবণ মেশানো আর প্রেশার কুকার দিয়ে বিজ্ঞানের অনেক বিষয় বোঝা যায়।"},
		words{"For each term, learn its cause and its unit.", "প্রতিটি বিষয়ের কারণ ও একক একসঙ্গে পড়ুন।"}},
	"Computer & ICT": {
		words{"Think of a desk: RAM is the table you work on, and the hard disk is the drawer where you keep things.", "পড়ার টেবিলের কথা ভাবুন। RAM হলো টেবিলের ওপরের জায়গা, যেখানে কাজ করেন। আর হার্ড ডিস্ক হলো ড্রয়ার, যেখানে জিনিস রেখে দেন।"},
		words{"Write the full form of each abbreviation in your notebook once.", "প্রতিটি সংক্ষিপ্ত নামের পূর্ণরূপ একবার খাতায় লিখুন।"}},
	"Mathematical Reasoning": {
		words{"Think of shopping. If the price of a 100-taka item rises by 10%, you pay 110 taka. Now do the same with the numbers of the question.", "কেনাকাটার হিসাব দিয়ে ভাবুন। ১০০ টাকার জিনিসের দাম ১০% বাড়লে দিতে হবে ১১০ টাকা। এবার প্রশ্নের সংখ্যাগুলো বসিয়ে দেখুন।"},
		words{"Try it with 100 or another small number first, then do the actual calculation.", "প্রথমে ১০০ বা ছোট কোনো সংখ্যা দিয়ে নিয়মটি বুঝে নিন, তারপর মূল অঙ্কটি করুন।"}},
	"Mental Ability": {
		words{"Take the series 2, 4, 8, 16 and find out how each number leads to the next one.", "২, ৪, ৮, ১৬ ধারাটি দেখুন। একটি সংখ্যা থেকে পরের সংখ্যাটি কীভাবে এসেছে, আগে সেটি বের করুন।"},
		words{"Write down the differences between neighbouring numbers. That often shows the pattern.", "পাশাপাশি সংখ্যাগুলোর পার্থক্য লিখুন। এতে প্যাটার্ন সহজে ধরা যায়।"}},
	"Ethics & Good Governance": {
		words{"Think of a shopkeeper who returns the extra money even when nobody notices. That is ethics.", "এমন একজন দোকানদারের কথা ভাবুন, যিনি কেউ খেয়াল না করলেও বাড়তি টাকা ফেরত দেন। এটাই নৈতিকতা।"},
		words{"Learn one key word for each concept, for example transparency = open information.", "প্রতিটি ধারণার সঙ্গে একটি মূল শব্দ মনে রাখুন, যেমন স্বচ্ছতা = তথ্যের উন্মুক্ততা।"}},
}

// general is used for subjects an admin added later.
var general = tip{
	words{"Explain the topic to a friend in one or two sentences. If you can do that, you have understood it.", "বিষয়টি এক-দুই বাক্যে বন্ধুকে বুঝিয়ে বলুন। বোঝাতে পারলে ধরে নিন, বিষয়টি আপনি বুঝেছেন।"},
	words{"Read the correct answer twice and try the question again tomorrow.", "সঠিক উত্তরটি দুবার পড়ুন এবং আগামীকাল প্রশ্নটি আবার চেষ্টা করুন।"},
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
		Summary:    fmt.Sprintf(words{"The correct answer is %s.", "সঠিক উত্তর: %s।"}.in(l), right),
		WhyCorrect: q.Explanation,
		Example:    q.SimpleExample,
		MemoryTip:  help.memory.in(l),
	}
	if out.WhyCorrect == "" {
		out.WhyCorrect = fmt.Sprintf(words{"This question is from the topic %s. The correct answer is %s.", "প্রশ্নটি %s টপিক থেকে এসেছে। সঠিক উত্তর: %s।"}.in(l), q.Topic, right)
	}
	if out.Example == "" {
		out.Example = help.example.in(l)
	}
	if r.Selected == Skipped {
		out.WhyWrong = words{"You skipped this question, so you did not lose any marks. Try to answer it next time.", "প্রশ্নটি স্কিপ করায় আপনার কোনো নম্বর কাটা যায়নি। পরের বার উত্তর দেওয়ার চেষ্টা করুন।"}.in(l)
	} else {
		out.WhyWrong = fmt.Sprintf(words{"You chose %s, but the correct answer is %s. Compare the two and note the difference.",
			"আপনি উত্তর দিয়েছিলেন %s, কিন্তু সঠিক উত্তর %s। দুটি পাশাপাশি রেখে পার্থক্যটি বুঝে নিন।"}.in(l),
			letter(r.Selected, l)+") "+q.Option(r.Selected), right)
	}
	return out, nil
}
