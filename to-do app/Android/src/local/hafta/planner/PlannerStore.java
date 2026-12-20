package local.hafta.planner;

import android.content.Context;
import android.content.SharedPreferences;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

final class PlannerStore {
    static final int ONCE = 0, THIS_WEEK = 1, WEEKLY = 2, MONTHLY = 3, YEARLY = 4;
    static final String[] FREQUENCIES = {
        "One time", "Multiple days this week", "Every week", "Every month", "Every year"
    };
    final SharedPreferences prefs;

    PlannerStore(Context context) {
        this(context.getSharedPreferences("my_planner", Context.MODE_PRIVATE));
    }

    PlannerStore(SharedPreferences prefs) {
        this.prefs = prefs;
    }

    static LocalDate monday(LocalDate date) {
        return date.with(DayOfWeek.MONDAY);
    }

    static int bit(LocalDate date) {
        return 1 << (date.getDayOfWeek().getValue() - 1);
    }

    static final class Rule {
        String id = UUID.randomUUID().toString();
        String seriesId = id;
        String title = "", note = "";
        LocalDate start = LocalDate.now(), effective, end;
        int frequency = ONCE, weekdays, minutes, clock = 540, reminder = -1;
        boolean count;

        static Rule read(JSONObject json) throws JSONException {
            Rule rule = new Rule();
            rule.id = json.getString("id");
            rule.seriesId = json.optString("series", rule.id);
            rule.title = json.getString("title");
            rule.note = json.optString("note");
            rule.start = LocalDate.parse(json.getString("start"));
            if (json.has("effective")) rule.effective = LocalDate.parse(json.getString("effective"));
            if (json.has("end")) rule.end = LocalDate.parse(json.getString("end"));
            rule.frequency = json.optInt("frequency");
            rule.weekdays = json.optInt("days");
            rule.minutes = json.optInt("minutes");
            rule.clock = json.optInt("clock", -1);
            rule.reminder = json.optInt("reminder", -1);
            rule.count = json.optBoolean("count");
            return rule;
        }

        JSONObject json() throws JSONException {
            JSONObject json = new JSONObject().put("id", id).put("series", seriesId).put("title", title).put("note", note)
                .put("start", start.toString()).put("frequency", frequency).put("days", weekdays)
                .put("minutes", minutes).put("clock", clock).put("reminder", reminder).put("count", count);
            if (end != null) json.put("end", end.toString());
            if (effective != null) json.put("effective", effective.toString());
            return json;
        }

        boolean occurs(LocalDate date) {
            if (date.isBefore(start) || (effective != null && date.isBefore(effective)) ||
                (end != null && !date.isBefore(end))) return false;
            int clampedDay = Math.min(start.getDayOfMonth(), date.lengthOfMonth());
            switch (frequency) {
                case ONCE: return date.equals(start);
                case WEEKLY: return (weekdays & bit(date)) != 0;
                case MONTHLY: return date.getDayOfMonth() == clampedDay;
                case YEARLY: return date.getMonth() == start.getMonth() && date.getDayOfMonth() == clampedDay;
                default: return false;
            }
        }
    }

    static final class Task {
        final Rule rule;
        final LocalDate date;
        LocalDate completed;
        int actual;
        boolean skipped;

        Task(Rule rule, LocalDate date) {
            this.rule = rule;
            this.date = date;
        }

        String key() { return rule.seriesId + "/" + date; }

        static Task read(JSONObject json) throws JSONException {
            Task task = new Task(Rule.read(json.getJSONObject("rule")), LocalDate.parse(json.getString("date")));
            String completion = json.optString("completed");
            if (!completion.isEmpty()) task.completed = LocalDate.parse(completion);
            task.actual = json.optInt("actual");
            task.skipped = json.optBoolean("skipped");
            return task;
        }

        JSONObject json() throws JSONException {
            JSONObject json = new JSONObject().put("rule", rule.json()).put("date", date.toString())
                .put("actual", actual).put("skipped", skipped);
            if (completed != null) json.put("completed", completed.toString());
            return json;
        }
    }

    static final class Comparison {
        final String title;
        final boolean count;
        int current, previous;
        Comparison(Task task) { title = task.rule.title; count = task.rule.count; }
    }

    static final class Statistics {
        int currentMinutes, previousMinutes, currentCount, previousCount;
        final ArrayList<Comparison> activities = new ArrayList<>();
    }

    List<Rule> rules() {
        try {
            JSONArray saved = new JSONArray(prefs.getString("rules", "[]"));
            List<Rule> rules = new ArrayList<>();
            for (int i = 0; i < saved.length(); i++) rules.add(Rule.read(saved.getJSONObject(i)));
            return rules;
        } catch (JSONException e) {
            throw new IllegalStateException("Unreadable planner rules", e);
        }
    }

    void saveRules(List<Rule> changes) {
        List<Rule> rules = rules();
        for (Rule change : changes) {
            rules.removeIf(rule -> rule.id.equals(change.id));
            rules.add(change);
        }
        writeRules(rules, outcomes());
    }

    void removeRule(Rule rule, LocalDate today) {
        List<Rule> rules = rules();
        rules.removeIf(item -> item.id.equals(rule.id));
        if (rule.frequency != ONCE) {
            rule.end = today;
            rules.add(rule);
        }
        Map<String, Task> saved = outcomes();
        saved.values().removeIf(task -> task.rule.seriesId.equals(rule.seriesId) && task.completed == null &&
            (rule.frequency == ONCE || !task.date.isBefore(today)));
        writeRules(rules, saved);
    }

    void replaceRule(Rule old, Rule replacement, LocalDate today) {
        old.end = today;
        replacement.effective = today;
        replacement.seriesId = old.seriesId;
        saveRules(java.util.Arrays.asList(old, replacement));
    }

    private void writeRules(List<Rule> rules, Map<String, Task> saved) {
        try {
            JSONArray json = new JSONArray();
            for (Rule rule : rules) json.put(rule.json());
            prefs.edit().putString("rules", json.toString()).putString("outcomes", encode(saved)).apply();
        } catch (JSONException e) {
            throw new IllegalStateException("Could not save planner rules", e);
        }
    }

    Map<String, Task> outcomes() {
        try {
            JSONArray saved = new JSONArray(prefs.getString("outcomes", "[]"));
            Map<String, Task> outcomes = new HashMap<>();
            for (int i = 0; i < saved.length(); i++) {
                Task task = Task.read(saved.getJSONObject(i));
                outcomes.put(task.key(), task);
            }
            return outcomes;
        } catch (JSONException e) {
            throw new IllegalStateException("Unreadable planner history", e);
        }
    }

    void record(Task task) {
        Map<String, Task> saved = outcomes();
        saved.put(task.key(), task);
        prefs.edit().putString("outcomes", encode(saved)).apply();
    }

    private static String encode(Map<String, Task> saved) {
        try {
            JSONArray json = new JSONArray();
            for (Task task : saved.values()) json.put(task.json());
            return json.toString();
        } catch (JSONException e) {
            throw new IllegalStateException("Could not save planner history", e);
        }
    }

    List<Task> tasks(LocalDate first, LocalDate end) {
        List<Rule> rules = rules();
        Map<String, Task> saved = outcomes();
        Map<String, Task> found = new LinkedHashMap<>();
        for (LocalDate day = first; day.isBefore(end); day = day.plusDays(1)) {
            for (Rule rule : rules) {
                if (rule.occurs(day)) {
                    Task task = new Task(rule, day);
                    found.put(task.key(), task);
                }
            }
        }
        for (Task task : saved.values()) {
            if (!task.date.isBefore(first) && task.date.isBefore(end)) found.put(task.key(), task);
        }
        ArrayList<Task> tasks = new ArrayList<>(found.values());
        tasks.removeIf(task -> task.skipped);
        tasks.sort(Comparator.comparing((Task task) -> task.date)
            .thenComparing(task -> task.completed != null)
            .thenComparingInt(task -> task.rule.clock)
            .thenComparing(task -> task.rule.title, String.CASE_INSENSITIVE_ORDER));
        return tasks;
    }

    Statistics stats(LocalDate selected) {
        LocalDate start = monday(selected), previous = start.minusWeeks(1), end = start.plusWeeks(1);
        Statistics result = new Statistics();
        Map<String, Comparison> byActivity = new LinkedHashMap<>();
        for (Task task : outcomes().values()) {
            LocalDate completed = task.completed;
            if (task.skipped || completed == null || completed.isBefore(previous) || !completed.isBefore(end)) continue;
            String key = task.rule.count + "/" + task.rule.title.toLowerCase(Locale.ROOT);
            Comparison activity = byActivity.computeIfAbsent(key, ignored -> new Comparison(task));
            if (completed.isBefore(start)) {
                result.previousCount++;
                if (!task.rule.count) result.previousMinutes += task.actual;
                activity.previous += task.rule.count ? 1 : task.actual;
            } else {
                result.currentCount++;
                if (!task.rule.count) result.currentMinutes += task.actual;
                activity.current += task.rule.count ? 1 : task.actual;
            }
        }
        result.activities.addAll(byActivity.values());
        result.activities.sort(Comparator.comparing((Comparison activity) -> activity.count)
            .thenComparingInt(activity -> -(activity.current + activity.previous))
            .thenComparing(activity -> activity.title, String.CASE_INSENSITIVE_ORDER));
        return result;
    }
}
