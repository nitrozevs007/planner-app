package local.hafta.planner;

import android.Manifest;
import android.animation.ValueAnimator;
import android.app.Dialog;
import android.app.Activity;
import android.app.AlertDialog;
import android.app.DatePickerDialog;
import android.app.TimePickerDialog;
import android.content.Intent;
import android.content.res.Configuration;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.RippleDrawable;
import android.os.Build;
import android.os.Bundle;
import android.text.InputFilter;
import android.text.InputType;
import android.text.SpannableString;
import android.text.style.ImageSpan;
import android.view.Gravity;
import android.view.View;
import android.view.animation.PathInterpolator;
import android.widget.FrameLayout;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.widget.AdapterView;
import android.widget.ArrayAdapter;
import android.widget.Button;
import android.widget.Switch;
import android.widget.EditText;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.Spinner;
import android.widget.TextView;
import android.widget.Toast;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

import static local.hafta.planner.PlannerStore.*;
import local.hafta.planner.PlannerIcon.Shape;

public class PlannerActivity extends Activity {
    private static final String[] DAYS = {"Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"};
    private static final String[] THEMES = {"Forest", "Ocean", "Lavender", "Ember", "Rose", "Custom"};
    private static final int[] COLORS = {0xFF36765B, 0xFF3977C4, 0xFF7855BF, 0xFFB45B33, 0xFFBA507B};
    private static final String[] REMINDERS = {
        "No reminder", "At task time", "5 minutes before", "15 minutes before",
        "30 minutes before", "1 hour before", "1 day before"
    };
    private static final int[] OFFSETS = {-1, 0, 5, 15, 30, 60, 1440};
    private static final DateTimeFormatter DATE = DateTimeFormatter.ofPattern("d MMM yyyy", Locale.ENGLISH);
    private static final DateTimeFormatter MONTH = DateTimeFormatter.ofPattern("MMMM yyyy", Locale.ENGLISH);
    private static final DateTimeFormatter DAY = DateTimeFormatter.ofPattern("d MMM", Locale.ENGLISH);
    private static final DateTimeFormatter WEEKDAY = DateTimeFormatter.ofPattern("EEEE", Locale.ENGLISH);
    private static final PathInterpolator EASE = new PathInterpolator(.2f, .75f, .22f, 1);
    private static final int PLAN = 0, CALENDAR = 1, STATS = 2;
    private static final String[] TAB_TITLES = {"Plan", "Calendar", "Stats"};
    private static final Shape[] TAB_ICONS = {Shape.PLAN, Shape.CALENDAR, Shape.STATS};

    private PlannerStore store;
    private LocalDate selected = LocalDate.now();
    private LocalDate calendarDate = LocalDate.now();
    private LocalDate statsDate = LocalDate.now();
    private int page, background, paper, ink, muted, accent, accentText, soft, border, lime;
    private boolean dark, showWeek;
    private FrameLayout viewport, nav;
    private View indicator;
    private ScrollView visiblePage;
    private Dialog profileSheet;
    private String welcomeName = "";
    private final TextView[] tabLabels = new TextView[3];
    private final int[] tabScroll = new int[3];

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        store = new PlannerStore(this);
        if (state != null) {
            selected = LocalDate.parse(state.getString("date", selected.toString()));
            calendarDate = LocalDate.parse(state.getString("calendar", calendarDate.toString()));
            statsDate = LocalDate.parse(state.getString("stats", statsDate.toString()));
            page = state.getInt("page");
            showWeek = state.getBoolean("overview");
        }
        openReminder(getIntent());
        render(false);
    }

    @Override protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        openReminder(intent);
        render(false);
    }

    @Override protected void onSaveInstanceState(Bundle state) {
        super.onSaveInstanceState(state);
        state.putString("date", selected.toString());
        state.putInt("page", page);
        state.putString("calendar", calendarDate.toString());
        state.putString("stats", statsDate.toString());
        state.putBoolean("overview", showWeek);
    }

    @Override protected void onResume() {
        super.onResume();
        Reminders.schedule(this);
    }

    private void openReminder(Intent intent) {
        String date = intent.getStringExtra("date");
        if (date == null) return;
        intent.removeExtra("date");
        LocalDate notificationDate;
        try {
            notificationDate = LocalDate.parse(date);
        } catch (java.time.DateTimeException invalid) {
            return;
        }
        if (notificationDate.getYear() < 1900 || notificationDate.getYear() > 9998) return;
        selected = notificationDate;
        page = PLAN;
        showWeek = false;
    }

    private void render(boolean animate) {
        palette();
        LinearLayout root = column();
        root.setBackgroundColor(background);
        if (Build.VERSION.SDK_INT >= 30) getWindow().setDecorFitsSystemWindows(false);
        setContentView(root);
        root.setOnApplyWindowInsetsListener((view, insets) -> {
            if (Build.VERSION.SDK_INT >= 30) {
                android.graphics.Insets safe = insets.getInsets(WindowInsets.Type.systemBars() |
                    WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                view.setPadding(safe.left, safe.top, safe.right, safe.bottom);
            } else {
                view.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(),
                    insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
            }
            return insets;
        });
        root.requestApplyInsets();
        getWindow().setStatusBarColor(background);
        getWindow().setNavigationBarColor(paper);
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController controller = getWindow().getInsetsController();
            int flags = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS |
                WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
            if (controller != null) controller.setSystemBarsAppearance(dark ? 0 : flags, flags);
        } else {
            int layout = View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN |
                View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION;
            int light = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
            root.setSystemUiVisibility(layout | (dark ? 0 : light));
        }

        String name = store.prefs.getString("name", "");
        if (name.isEmpty() || store.prefs.getBoolean("loggedOut", false)) {
            viewport = null;
            visiblePage = null;
            LinearLayout body = column();
            body.setPadding(dp(24), dp(24), dp(24), dp(24));
            root.addView(scrolling(body), new LinearLayout.LayoutParams(-1, 0, 1));
            welcome(body, name);
            reveal(body, animate);
            return;
        }

        viewport = new FrameLayout(this);
        viewport.setClipChildren(true);
        root.addView(viewport, new LinearLayout.LayoutParams(-1, 0, 1));
        visiblePage = pageView(page);
        viewport.addView(visiblePage, new FrameLayout.LayoutParams(-1, -1));
        root.addView(navigation());
        reveal(visiblePage, animate);
    }

    private ScrollView pageView(int destination) {
        ScrollView scroll = new ScrollView(this);
        scroll.setFillViewport(true);
        scroll.setVerticalScrollBarEnabled(false);
        LinearLayout body = column();
        body.setPadding(dp(16), dp(16), dp(16), dp(16));
        scroll.addView(body);
        header(body, destination, store.prefs.getString("name", ""));
        if (destination == PLAN) plan(body);
        if (destination == CALENDAR) calendar(body);
        if (destination == STATS) stats(body);
        return scroll;
    }

    private void refresh(boolean animate) {
        if (viewport == null || store.prefs.getBoolean("loggedOut", false)) {
            render(animate);
            return;
        }
        int position = animate ? 0 : visiblePage.getScrollY();
        visiblePage = pageView(page);
        viewport.removeAllViews();
        viewport.addView(visiblePage, new FrameLayout.LayoutParams(-1, -1));
        ScrollView updated = visiblePage;
        updated.post(() -> updated.scrollTo(0, position));
        reveal(visiblePage, animate);
    }

    private void reveal(View view, boolean animate) {
        if (!animate || !ValueAnimator.areAnimatorsEnabled()) return;
        view.setAlpha(.82f);
        view.setTranslationX(dp(10));
        view.animate().alpha(1).translationX(0).setDuration(230).setInterpolator(EASE).start();
    }

    private View navigation() {
        LinearLayout base = column();
        base.setBackgroundColor(paper);
        divider(base, 0);
        nav = new FrameLayout(this);
        LinearLayout.LayoutParams track = new LinearLayout.LayoutParams(-1, dp(46));
        track.setMargins(dp(16), dp(8), dp(16), dp(8));
        base.addView(nav, track);

        indicator = new View(this);
        indicator.setBackground(rounded(soft, 24));
        nav.addView(indicator, new FrameLayout.LayoutParams(0, -1));

        LinearLayout tabs = row();
        nav.addView(tabs, new FrameLayout.LayoutParams(-1, -1));
        for (int i = 0; i < tabLabels.length; i++) {
            int destination = i;
            TextView tab = text("", 14, muted);
            tab.setGravity(Gravity.CENTER);
            tab.setTypeface(Typeface.create("sans-serif-medium", Typeface.NORMAL));
            tab.setCompoundDrawablePadding(dp(7));
            tab.setBackground(ripple(Color.TRANSPARENT, 24));
            tab.setContentDescription(TAB_TITLES[i]);
            tab.setOnClickListener(view -> goToTab(destination));
            LinearLayout container = row();
            container.setGravity(Gravity.CENTER);
            container.addView(tab, new LinearLayout.LayoutParams(-1, -1));
            LinearLayout.LayoutParams width = new LinearLayout.LayoutParams(0, -1, 1);
            if (i > 0) width.leftMargin = dp(6);
            tabs.addView(container, width);
            tabLabels[i] = tab;
        }
        updateTabs();
        nav.addOnLayoutChangeListener((view, l, t, r, b, oldL, oldT, oldR, oldB) -> {
            if (r - l != oldR - oldL) positionIndicator(false);
        });
        return base;
    }

    private void positionIndicator(boolean animate) {
        int width = (nav.getWidth() - dp(12)) / tabLabels.length;
        if (width <= 0) return;
        if (indicator.getLayoutParams().width != width) {
            indicator.getLayoutParams().width = width;
            indicator.requestLayout();
        }
        float x = (width + dp(6)) * page;
        indicator.animate().cancel();
        if (animate) indicator.animate().translationX(x).setDuration(340).setInterpolator(EASE).start();
        else indicator.setTranslationX(x);
    }

    private void updateTabs() {
        for (int i = 0; i < tabLabels.length; i++) {
            TextView tab = tabLabels[i];
            boolean active = i == page;
            int color = active ? accentText : muted;
            tab.setTextColor(color);
            tab.setSelected(active);
            SpannableString label = new SpannableString(active ? "  " + TAB_TITLES[i] : " ");
            PlannerIcon image = glyph(TAB_ICONS[i], color, 18);
            label.setSpan(new ImageSpan(image, ImageSpan.ALIGN_BASELINE), 0, 1, android.text.Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
            tab.setText(label);
        }
    }

    private void goToTab(int destination) {
        if (page == destination) return;
        int direction = destination > page ? 1 : -1;
        tabScroll[page] = visiblePage.getScrollY();
        page = destination;
        ScrollView departing = visiblePage;
        ScrollView arriving = pageView(destination);
        visiblePage = arriving;
        viewport.removeAllViews();
        viewport.addView(departing, new FrameLayout.LayoutParams(-1, -1));
        viewport.addView(arriving, new FrameLayout.LayoutParams(-1, -1));
        int scrollY = tabScroll[destination];
        arriving.post(() -> arriving.scrollTo(0, scrollY));
        updateTabs();
        boolean animate = ValueAnimator.areAnimatorsEnabled() && viewport.getWidth() > 0;
        positionIndicator(animate);
        if (!animate) {
            viewport.removeView(departing);
            return;
        }
        int distance = viewport.getWidth() * direction;
        FrameLayout stage = viewport;
        departing.animate().cancel();
        departing.setTranslationX(0);
        departing.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS);
        arriving.setTranslationX(distance);
        departing.animate().translationX(-distance).setDuration(340).setInterpolator(EASE)
            .withEndAction(() -> stage.removeView(departing)).start();
        arriving.animate().translationX(0).setDuration(340).setInterpolator(EASE).start();
    }

    private void palette() {
        int appearance = store.prefs.getInt("appearance", 0);
        dark = appearance == 2 || (appearance == 0 &&
            (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) ==
                Configuration.UI_MODE_NIGHT_YES);
        int theme = store.prefs.getInt("theme", 0);
        int chosen = theme == 5 ? store.prefs.getInt("custom", COLORS[0]) : COLORS[theme];
        accent = mix(chosen, Color.BLACK, .13f);
        while (luminance(accent) > .173) accent = mix(accent, Color.BLACK, .08f);
        accentText = dark ? mix(chosen, Color.WHITE, .56f) : accent;
        background = mix(dark ? 0xFF111318 : 0xFFF9F8F5, chosen, dark ? .075f : .025f);
        paper = mix(dark ? 0xFF1C1F26 : Color.WHITE, chosen, .045f);
        ink = dark ? 0xFFF3F2F5 : 0xFF1D2027;
        muted = dark ? 0xFFB5B6C3 : 0xFF555866;
        soft = mix(dark ? 0xFF232630 : Color.WHITE, chosen, dark ? .28f : .13f);
        border = mix(dark ? 0xFF3B3E49 : 0xFFE2E0E4, chosen, .10f);
        lime = mix(chosen, Color.WHITE, .63f);
    }

    private void header(LinearLayout body, int destination, String name) {
        LinearLayout line = row();
        line.setGravity(Gravity.CENTER_VERTICAL);
        String[] titles = {"Weekly plan", "Calendar", "Weekly stats"};
        TextView title = serif(titles[destination], 34);
        line.addView(title, new LinearLayout.LayoutParams(0, -2, 1));
        if (destination != STATS) {
            LocalDate date = destination == CALENDAR ? calendarDate : selected;
            int frequency = destination == PLAN && showWeek ? THIS_WEEK : ONCE;
            TextView add = action("Add", Shape.ADD, true, () -> editor(null, null, date, frequency));
            add.setContentDescription("Add task");
            line.addView(add);
        } else if (!monday(statsDate).equals(monday(LocalDate.now()))) {
            line.addView(button("This week", false, () -> { statsDate = LocalDate.now(); refresh(true); }));
        }
        FrameLayout profileButton = new FrameLayout(this);
        profileButton.setContentDescription("Profile and settings, " + name);
        profileButton.setOnClickListener(view -> settings(name));
        profileButton.addView(avatar(name, 38), new FrameLayout.LayoutParams(dp(38), dp(38), Gravity.CENTER));
        LinearLayout.LayoutParams avatarSlot = new LinearLayout.LayoutParams(dp(44), dp(44));
        avatarSlot.leftMargin = dp(5);
        line.addView(profileButton, avatarSlot);
        body.addView(line);
        gap(body, 18);
    }

    private void plan(LinearLayout body) {
        LocalDate week = monday(selected);
        List<Task> weekly = store.tasks(week, week.plusWeeks(1));
        weekBar(body, week, offset -> selectPlan(selected.plusWeeks(offset), showWeek));
        gap(body, 10);
        twoActions(body, button("Today", false, () -> selectPlan(LocalDate.now(), false)),
            action("Plan next week", Shape.CALENDAR_ADD, false,
                () -> selectPlan(monday(LocalDate.now()).plusWeeks(1), true)));

        gap(body, 10);
        LinearLayout days = row();
        int completed = 0;
        for (int i = 0; i < 7; i++) {
            LocalDate date = week.plusDays(i);
            List<Task> scheduled = dayTasks(weekly, date);
            int done = 0;
            for (Task task : scheduled) if (task.completed != null) done++;
            completed += done;
            boolean active = !showWeek && date.equals(selected);
            boolean today = date.equals(LocalDate.now());
            int indication = active ? lime : accentText;
            LinearLayout tile = column();
            tile.setGravity(Gravity.CENTER);
            tile.setBackground(outlinedRipple(active ? accent : paper,
                active ? Color.TRANSPARENT : today ? accent : border, 10));
            TextView name = semibold(DAYS[i], 10, active ? 0xFFECE9F2 : muted);
            tile.addView(name);
            gap(tile, 4);
            TextView number = semibold(String.valueOf(date.getDayOfMonth()), 20, active ? Color.WHITE : ink);
            tile.addView(number);
            gap(tile, 3);
            TextView count = semibold(scheduled.isEmpty() ? (today ? "•" : " ") :
                (done == scheduled.size() ? "✓" : String.valueOf(scheduled.size())), 10, indication);
            count.setGravity(Gravity.CENTER);
            tile.addView(count, new LinearLayout.LayoutParams(-1, dp(14)));
            tile.setContentDescription(WEEKDAY.format(date) + ", " + DAY.format(date) + ", " + scheduled.size() +
                (scheduled.size() == 1 ? " task" : " tasks") + (today ? ", today" : ""));
            tile.setSelected(active);
            tile.setOnClickListener(view -> selectPlan(date, false));
            LinearLayout.LayoutParams size = new LinearLayout.LayoutParams(0, dp(72), 1);
            if (i > 0) size.leftMargin = dp(4);
            days.addView(tile, size);
        }
        body.addView(days);

        gap(body, 12);
        LinearLayout progress = row();
        progress.setGravity(Gravity.CENTER_VERTICAL);
        progress.addView(semibold(completed + " of " + weekly.size() + " tasks complete", 12, muted));
        LinearLayout.LayoutParams trackSize = new LinearLayout.LayoutParams(0, dp(4), 1);
        trackSize.leftMargin = dp(12);
        progress.addView(progressTrack(completed, Math.max(weekly.size(), 1), accentText, soft), trackSize);
        body.addView(progress);

        gap(body, 18);
        LinearLayout dayHeader = row(), caption = column();
        dayHeader.setGravity(Gravity.CENTER_VERTICAL);
        caption.addView(serif(showWeek ? "All week" : WEEKDAY.format(selected), 22));
        if (!showWeek) {
            gap(caption, 3);
            caption.addView(text(DAY.format(selected), 15, muted));
        }
        dayHeader.addView(caption, new LinearLayout.LayoutParams(0, -2, 1));
        dayHeader.addView(button(showWeek ? "Day view" : "All week", false, () -> selectPlan(selected, !showWeek)));
        body.addView(dayHeader);
        gap(body, 18);

        if (showWeek) {
            if (weekly.isEmpty()) {
                empty(body, Shape.CALENDAR_ADD, "Your week is open", "Add a task once or schedule it on multiple days.");
            } else {
                for (int i = 0; i < 7; i++) {
                    LocalDate date = week.plusDays(i);
                    List<Task> tasks = dayTasks(weekly, date);
                    if (tasks.isEmpty()) continue;
                    body.addView(semibold(WEEKDAY.format(date) + " · " + DAY.format(date), 15, ink));
                    gap(body, 7);
                    taskList(body, tasks);
                    gap(body, 18);
                }
            }
        } else {
            List<Task> tasks = dayTasks(weekly, selected);
            if (tasks.isEmpty()) empty(body, Shape.CALENDAR_ADD, "Nothing planned for this day", "Add a task to get started.");
            else taskList(body, tasks);
        }
    }

    private void selectPlan(LocalDate date, boolean overview) {
        selected = date;
        showWeek = overview;
        refresh(true);
    }

    private List<Task> dayTasks(List<Task> tasks, LocalDate date) {
        ArrayList<Task> selected = new ArrayList<>();
        for (Task task : tasks) if (task.date.equals(date)) selected.add(task);
        return selected;
    }

    private void weekBar(LinearLayout body, LocalDate week, java.util.function.IntConsumer shift) {
        LinearLayout controls = framedRow();
        controls.addView(iconButton(Shape.LEFT, "Previous week", () -> shift.accept(-1)), new LinearLayout.LayoutParams(dp(44), dp(44)));
        TextView range = semibold(weekLabel(week), 15, ink);
        range.setGravity(Gravity.CENTER);
        controls.addView(range, new LinearLayout.LayoutParams(0, dp(44), 1));
        controls.addView(iconButton(Shape.RIGHT, "Next week", () -> shift.accept(1)), new LinearLayout.LayoutParams(dp(44), dp(44)));
        body.addView(controls);
    }

    private String weekLabel(LocalDate start) {
        LocalDate end = start.plusDays(6);
        if (start.getYear() != end.getYear()) return DATE.format(start) + " – " + DATE.format(end);
        if (start.getMonth() != end.getMonth()) return DAY.format(start) + " – " + DATE.format(end);
        return start.getDayOfMonth() + "–" + DATE.format(end);
    }

    private void calendar(LinearLayout body) {
        YearMonth month = YearMonth.from(calendarDate);
        LinearLayout header = framedRow();
        header.addView(iconButton(Shape.LEFT, "Previous month", () -> selectCalendar(calendarDate.minusMonths(1))),
            new LinearLayout.LayoutParams(dp(44), dp(44)));
        TextView title = action(MONTH.format(month) + "  ⌄", null, false, () -> chooseDate(calendarDate, this::selectCalendar));
        title.setTextColor(ink);
        title.setBackground(ripple(Color.TRANSPARENT, 10));
        title.setContentDescription("Jump to date, " + MONTH.format(month));
        header.addView(title, new LinearLayout.LayoutParams(0, dp(44), 1));
        header.addView(iconButton(Shape.RIGHT, "Next month", () -> selectCalendar(calendarDate.plusMonths(1))),
            new LinearLayout.LayoutParams(dp(44), dp(44)));
        body.addView(header);
        gap(body, 12);
        twoActions(body, button("Today", false, () -> selectCalendar(LocalDate.now())),
            action("Repeating plans", Shape.REPEAT, false, this::repeatingPlans));
        gap(body, 12);

        LinearLayout grid = column();
        grid.setBackground(stroked(paper, border, 16));
        grid.setPadding(dp(10), dp(10), dp(10), dp(10));
        LinearLayout days = row();
        for (String day : DAYS) {
            TextView label = semibold(day, 10, muted);
            label.setGravity(Gravity.CENTER);
            label.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO);
            gridCell(days, label, -2);
        }
        grid.addView(days);
        LocalDate first = month.atDay(1);
        int blanks = first.getDayOfWeek().getValue() - 1;
        List<Task> monthly = store.tasks(first, first.plusMonths(1));
        for (int offset = 0; offset < blanks + month.lengthOfMonth(); offset += 7) {
            LinearLayout line = row();
            for (int column = 0; column < 7; column++) {
                int day = offset + column - blanks + 1;
                if (day < 1 || day > month.lengthOfMonth()) {
                    gridCell(line, new View(this), dp(44));
                    continue;
                }
                LocalDate date = month.atDay(day);
                boolean active = date.equals(calendarDate);
                boolean today = date.equals(LocalDate.now());
                int count = dayTasks(monthly, date).size();
                LinearLayout cell = column();
                cell.setGravity(Gravity.CENTER);
                cell.setBackground(ripple(active ? accent : today ? soft : Color.TRANSPARENT, 9));
                TextView number = (active || today) ? semibold(String.valueOf(day), 15, active ? Color.WHITE : ink) :
                    text(String.valueOf(day), 15, ink);
                cell.addView(number);
                gap(cell, 3);
                View dot = new View(this);
                dot.setBackground(rounded(count > 0 ? (active ? lime : accentText) : Color.TRANSPARENT, 2));
                cell.addView(dot, new LinearLayout.LayoutParams(dp(4), dp(4)));
                cell.setContentDescription(WEEKDAY.format(date) + ", " + DAY.format(date) + ", " + count +
                    (count == 1 ? " task" : " tasks"));
                cell.setSelected(active);
                cell.setOnClickListener(view -> selectCalendar(date));
                gridCell(line, cell, dp(44));
            }
            gap(grid, 4);
            grid.addView(line);
        }
        body.addView(grid);
        gap(body, 18);
        body.addView(serif(WEEKDAY.format(calendarDate) + " · " + DAY.format(calendarDate), 22));
        gap(body, 18);
        List<Task> tasks = dayTasks(monthly, calendarDate);
        if (tasks.isEmpty()) empty(body, Shape.CALENDAR_ADD, "Nothing planned for this day", "Add a task for this date.");
        else taskList(body, tasks);
    }

    private void gridCell(LinearLayout row, View child, int height) {
        LinearLayout.LayoutParams size = new LinearLayout.LayoutParams(0, height, 1);
        if (row.getChildCount() > 0) size.leftMargin = dp(4);
        row.addView(child, size);
    }

    private LinearLayout framedRow() {
        LinearLayout line = row();
        line.setGravity(Gravity.CENTER_VERTICAL);
        line.setBackground(stroked(paper, border, 10));
        return line;
    }

    private void twoActions(LinearLayout body, View left, View right) {
        LinearLayout line = row();
        line.addView(left);
        line.addView(new View(this), new LinearLayout.LayoutParams(0, 1, 1));
        line.addView(right);
        body.addView(line);
    }

    private void selectCalendar(LocalDate date) {
        calendarDate = date;
        refresh(true);
    }

    private void chooseDate(LocalDate date, java.util.function.Consumer<LocalDate> selected) {
        new DatePickerDialog(dialogContext(), (picker, year, month, day) ->
            selected.accept(LocalDate.of(year, month + 1, day)),
            date.getYear(), date.getMonthValue() - 1, date.getDayOfMonth()).show();
    }

    private void empty(LinearLayout body, Shape symbol, String title, String message) {
        LinearLayout empty = column();
        empty.setBackground(stroked(paper, border, 16));
        empty.setMinimumHeight(dp(166));
        empty.setGravity(Gravity.CENTER);
        empty.setPadding(dp(20), dp(20), dp(20), dp(20));
        empty.addView(iconTile(symbol, 52, 23, 16));
        gap(empty, 10);
        TextView heading = serif(title, 20);
        heading.setGravity(Gravity.CENTER);
        empty.addView(heading);
        gap(empty, 10);
        TextView text = text(message, 15, muted);
        text.setGravity(Gravity.CENTER);
        empty.addView(text);
        body.addView(empty, new LinearLayout.LayoutParams(-1, -2));
    }

    private void taskList(LinearLayout body, List<Task> tasks) {
        LinearLayout card = column();
        card.setBackground(stroked(paper, border, 16));
        for (Task task : tasks) {
            if (card.getChildCount() > 0) divider(card, 12);
            LinearLayout line = row();
            line.setGravity(Gravity.CENTER_VERTICAL);
            line.setPadding(dp(7), dp(10), dp(7), dp(10));
            boolean done = task.completed != null;
            View check = done ? iconTile(Shape.DONE, 44, 22, 0) :
                iconButton(Shape.CIRCLE, "Complete " + task.rule.title, () -> completion(task));
            if (done) check.setContentDescription("Completed");
            line.addView(check, new LinearLayout.LayoutParams(dp(44), dp(44)));

            LinearLayout details = column();
            details.setPadding(dp(5), 0, dp(5), 0);
            TextView title = semibold(task.rule.title, 15, done ? muted : ink);
            if (done) title.setPaintFlags(title.getPaintFlags() | android.graphics.Paint.STRIKE_THRU_TEXT_FLAG);
            details.addView(title);
            if (!task.rule.note.isEmpty()) {
                gap(details, 5);
                details.addView(text(task.rule.note, 12, muted));
            }
            gap(details, 5);
            LinearLayout meta = row();
            meta.setGravity(Gravity.CENTER_VERTICAL);
            String time = task.rule.clock < 0 ? "Anytime" : clock(task.rule.clock);
            int minutes = done ? task.actual : task.rule.minutes;
            String metric = task.rule.count ? " · Count" : minutes > 0 ? " · " + minutes + " min" : "";
            meta.addView(semibold(time + metric, 12, muted));
            if (!done && task.rule.clock >= 0 && task.rule.reminder >= 0) metaIcon(meta, Shape.BELL);
            if (task.rule.frequency >= WEEKLY) metaIcon(meta, Shape.REPEAT);
            details.addView(meta);
            line.addView(details, new LinearLayout.LayoutParams(0, -2, 1));
            View more = iconButton(Shape.MORE, "Actions for " + task.rule.title, () -> {});
            more.setOnClickListener(anchor -> taskActions(task, anchor));
            line.addView(more, new LinearLayout.LayoutParams(dp(44), dp(44)));
            card.addView(line);
        }
        body.addView(card);
    }

    private void metaIcon(LinearLayout row, Shape shape) {
        ImageView icon = iconView(shape, muted, 12);
        LinearLayout.LayoutParams size = new LinearLayout.LayoutParams(dp(12), dp(12));
        size.leftMargin = dp(7);
        row.addView(icon, size);
    }

    private void completion(Task task) {
        LinearLayout fields = dialogFields();
        fields.addView(semibold(task.rule.title, 17, ink));
        gap(fields, 16);
        EditText actual = field("0", "" + task.rule.minutes, InputType.TYPE_CLASS_NUMBER, 4);
        if (!task.rule.count) {
            addField(fields, "Actual minutes", actual);
            gap(fields, 16);
        }
        fields.addView(text(task.rule.count ? "Adds 1 completion to your weekly stats." :
            "These minutes will be added to your weekly stats.", 15, muted));
        EditorSheet dialog = new EditorSheet("Complete task?", fields, "Confirm completion", false);
        dialog.positive.setOnClickListener(view -> {
            Integer minutes = task.rule.count ? Integer.valueOf(0) : duration(actual);
            if (minutes == null) return;
            task.actual = minutes;
            task.completed = LocalDate.now();
            store.record(task);
            dialog.dismiss();
            changed();
        });
    }

    private void taskActions(Task task, View anchor) {
        android.widget.PopupMenu menu = new android.widget.PopupMenu(dialogContext(), anchor);
        menu.getMenu().add(task.rule.frequency == ONCE ? "Edit task" : "Edit this occurrence")
            .setOnMenuItemClickListener(item -> {
                editor(task.rule, task, task.date);
                return true;
            });
        if (task.completed != null) {
            menu.getMenu().add("Mark incomplete").setOnMenuItemClickListener(item -> {
                task.completed = null;
                task.actual = 0;
                store.record(task);
                changed();
                return true;
            });
        }
        menu.getMenu().add(task.rule.frequency == ONCE ? "Delete task" : "Delete this occurrence")
            .setOnMenuItemClickListener(item -> {
                ask("Delete task?", task.rule.frequency == ONCE ? task.rule.title :
                    "Remove this occurrence of " + task.rule.title + ". The repeating plan will continue.",
                    "Delete", () -> {
                        task.skipped = true;
                        task.completed = null;
                        store.record(task);
                        changed();
                    });
                return true;
            });
        menu.show();
    }

    private void stats(LinearLayout body) {
        LocalDate week = monday(statsDate);
        weekBar(body, week, offset -> { statsDate = statsDate.plusWeeks(offset); refresh(true); });
        gap(body, 18);
        Statistics values = store.stats(week);
        boolean current = week.equals(monday(LocalDate.now()));
        String currentLabel = current ? "This week" : "Selected week";
        String previousLabel = current ? "Last week" : "Previous week";
        LinearLayout summaries = row();
        summaries.addView(summary(currentLabel, values.currentMinutes, values.currentCount, true),
            new LinearLayout.LayoutParams(0, -2, 1));
        LinearLayout.LayoutParams previous = new LinearLayout.LayoutParams(0, -2, 1);
        previous.leftMargin = dp(8);
        summaries.addView(summary(previousLabel, values.previousMinutes, values.previousCount, false), previous);
        body.addView(summaries);
        gap(body, 17);
        if (values.activities.isEmpty()) {
            empty(body, Shape.STATS, "No completed tasks yet",
                "Confirm a task to see its minutes or completion count here.");
            return;
        }
        body.addView(serif("By activity", 22));
        gap(body, 17);
        LinearLayout list = column();
        list.setBackground(stroked(paper, border, 16));
        for (Comparison activity : values.activities) {
            if (list.getChildCount() > 0) divider(list, 14);
            LinearLayout entry = column();
            entry.setPadding(dp(14), dp(14), dp(14), dp(14));
            entry.addView(semibold(activity.title, 17, ink));
            gap(entry, 9);
            int scale = Math.max(1, Math.max(activity.current, activity.previous));
            bar(entry, currentLabel, activity.count, activity.current, scale, accentText);
            gap(entry, 9);
            bar(entry, previousLabel, activity.count, activity.previous, scale, lime);
            list.addView(entry);
        }
        body.addView(list);
    }

    private LinearLayout summary(String label, int minutes, int tasks, boolean primary) {
        LinearLayout box = column();
        box.setPadding(dp(13), dp(13), dp(13), dp(13));
        box.setBackground(rounded(primary ? accent : soft, 14));
        int color = primary ? Color.WHITE : ink;
        box.addView(semibold(label, 15, color));
        gap(box, 7);
        box.addView(semibold(minutes + " min", 23, color));
        gap(box, 7);
        box.addView(text(tasks + (tasks == 1 ? " task" : " tasks") + " completed", 12,
            primary ? 0xFFECE9F2 : muted));
        return box;
    }

    private void bar(LinearLayout body, String label, boolean count, int value, int scale, int color) {
        LinearLayout line = row();
        line.addView(text(label, 12, muted), new LinearLayout.LayoutParams(0, -2, 1));
        line.addView(semibold(value + (count ? (value == 1 ? " time" : " times") : " min"), 12, ink));
        body.addView(line);
        gap(body, 4);
        body.addView(progressTrack(value, scale, color, background), new LinearLayout.LayoutParams(-1, dp(5)));
    }

    private LinearLayout progressTrack(int value, int scale, int color, int trackColor) {
        LinearLayout track = row();
        track.setBackground(rounded(trackColor, 3));
        if (value > 0) {
            View fill = new View(this);
            fill.setBackground(rounded(color, 3));
            track.addView(fill, new LinearLayout.LayoutParams(0, -1, value));
            if (value < scale) track.addView(new View(this), new LinearLayout.LayoutParams(0, -1, scale - value));
        }
        track.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO);
        return track;
    }

    private void editor(Rule source, Task occurrence, LocalDate date) {
        editor(source, occurrence, date, ONCE);
    }

    private void editor(Rule source, Task occurrence, LocalDate date, int initialFrequency) {
        boolean oneOccurrence = occurrence != null;
        boolean completed = oneOccurrence && occurrence.completed != null;
        boolean series = source != null && !oneOccurrence;
        LinearLayout fields = dialogFields();
        EditText title = field("e.g. Read a book", source == null ? "" : source.title,
            InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_CAP_SENTENCES, 120);
        addField(fields, "Task name", title);
        gap(fields, 17);
        boolean[] trackCount = {source != null && source.count};
        LocalDate[] day = {date};
        Spinner frequency = spinner(series ? new String[]{FREQUENCIES[WEEKLY], FREQUENCIES[MONTHLY],
            FREQUENCIES[YEARLY]} : FREQUENCIES, series ? source.frequency - WEEKLY : initialFrequency);
        if (!oneOccurrence) {
            addField(fields, "Schedule", frequency);
            gap(fields, 17);
        }
        Button datePicker = button(DATE.format(date), false, () -> {});
        datePicker.setContentDescription("Task date");
        datePicker.setOnClickListener(view -> new DatePickerDialog(dialogContext(), (picker, year, month, number) -> {
            day[0] = LocalDate.of(year, month + 1, number);
            datePicker.setText(DATE.format(day[0]));
        }, day[0].getYear(), day[0].getMonthValue() - 1, day[0].getDayOfMonth()).show());
        LinearLayout weekInputs = column(), days = row();
        weekInputs.addView(text("Days", 14, ink));
        int[] chosenDays = {source != null && source.weekdays != 0 ? source.weekdays : bit(date)};
        ArrayList<Button> weekdays = new ArrayList<>();
        Runnable[] updateConfirmation = {() -> {}};
        for (int i = 0; i < 7; i++) {
            int bit = 1 << i;
            Button weekday = button(DAYS[i], (chosenDays[0] & bit) != 0, () -> {});
            weekday.setTextSize(11);
            weekday.setPadding(0, 0, 0, 0);
            weekday.setOnClickListener(view -> {
                chosenDays[0] ^= bit;
                style(weekday, (chosenDays[0] & bit) != 0);
                updateConfirmation[0].run();
            });
            weekdays.add(weekday);
            weighted(days, weekday);
        }
        weekInputs.addView(days);
        LinearLayout presets = row();
        weighted(presets, button("Weekdays", false, () -> {
            selectDays(weekdays, chosenDays, 31);
            updateConfirmation[0].run();
        }));
        weighted(presets, button("Every day", false, () -> {
            selectDays(weekdays, chosenDays, 127);
            updateConfirmation[0].run();
        }));
        weekInputs.addView(presets);
        fields.addView(weekInputs);
        gap(fields, 10);

        LinearLayout measure = row();
        measure.setPadding(dp(3), dp(3), dp(3), dp(3));
        measure.setBackground(rounded(soft, 9));
        addField(fields, "Track by", measure);
        gap(fields, 17);
        LinearLayout durationField = column();
        EditText minutes = field("0", source == null ? "" : "" + source.minutes,
            InputType.TYPE_CLASS_NUMBER, 4);
        addField(durationField, "Planned minutes", minutes);
        gap(durationField, 14);
        fields.addView(durationField);

        Switch timed = new Switch(dialogContext());
        timed.setText("Set a time");
        timed.setTextColor(ink);
        timed.setTextSize(16);
        timed.setMinimumHeight(dp(44));
        timed.setChecked(source == null || source.clock >= 0);
        fields.addView(timed);
        LinearLayout dateField = column();
        if (!oneOccurrence) addField(dateField, "Date", datePicker);
        fields.addView(dateField);
        int[] time = {source == null || source.clock < 0 ? 540 : source.clock};
        Button timePicker = button(clock(time[0]), false, () -> {});
        timePicker.setContentDescription("Task time");
        timePicker.setOnClickListener(view -> new TimePickerDialog(dialogContext(), (picker, hour, minute) -> {
            time[0] = 60 * hour + minute;
            timePicker.setText(clock(time[0]));
        }, time[0] / 60, time[0] % 60, true).show());
        LinearLayout timeField = column();
        addField(timeField, "Time", timePicker);
        fields.addView(timeField);
        int reminderIndex = source == null ? 1 : 0;
        if (source != null) {
            for (int i = 0; i < OFFSETS.length; i++) if (source.reminder == OFFSETS[i]) reminderIndex = i;
        }
        Spinner reminder = spinner(REMINDERS, reminderIndex);
        LinearLayout reminderField = column();
        addField(reminderField, "Reminder", reminder);
        fields.addView(reminderField);
        gap(fields, 17);
        EditText note = field("Details", source == null ? "" : source.note,
            InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_MULTI_LINE, 1000);
        addField(fields, "Notes (optional)", note);

        Runnable updateTime = () -> {
            int visibility = timed.isChecked() ? View.VISIBLE : View.GONE;
            timeField.setVisibility(visibility);
            reminderField.setVisibility(visibility);
        };
        timed.setOnCheckedChangeListener((view, checked) -> updateTime.run());
        updateTime.run();
        TextView byMinutes = segment("Minutes", !trackCount[0], () -> {});
        TextView byCount = segment("Count", trackCount[0], () -> {});
        measure.addView(byMinutes, new LinearLayout.LayoutParams(0, dp(32), 1));
        measure.addView(byCount, new LinearLayout.LayoutParams(0, dp(32), 1));
        byMinutes.setEnabled(!completed);
        byCount.setEnabled(!completed);
        Runnable updateMeasure = () -> {
            styleSegment(byMinutes, !trackCount[0]);
            styleSegment(byCount, trackCount[0]);
            durationField.setVisibility(trackCount[0] ? View.GONE : View.VISIBLE);
        };
        byMinutes.setOnClickListener(view -> {
            if (trackCount[0]) {
                trackCount[0] = false;
                timed.setChecked(true);
                updateMeasure.run();
            }
        });
        byCount.setOnClickListener(view -> {
            if (!trackCount[0]) {
                trackCount[0] = true;
                timed.setChecked(false);
                updateMeasure.run();
            }
        });
        updateMeasure.run();
        Runnable updateSchedule = () -> {
            int ordinal = series ? frequency.getSelectedItemPosition() + WEEKLY : frequency.getSelectedItemPosition();
            weekInputs.setVisibility(!oneOccurrence && (ordinal == THIS_WEEK || ordinal == WEEKLY) ? View.VISIBLE : View.GONE);
            dateField.setVisibility(oneOccurrence || ordinal == THIS_WEEK ? View.GONE : View.VISIBLE);
        };
        updateSchedule.run();

        EditorSheet dialog = new EditorSheet(source == null ? "New task" : series ? "Edit repeating plan" : "Edit task",
            fields, "Save", true);
        updateConfirmation[0] = () -> {
            int ordinal = frequency.getSelectedItemPosition();
            dialog.positive.setText(source != null ? "Save" : ordinal >= WEEKLY ?
                "Save repeating plan" : ordinal == THIS_WEEK && Integer.bitCount(chosenDays[0]) > 1 ?
                    "Add " + Integer.bitCount(chosenDays[0]) + " tasks" : "Save");
        };
        selection(frequency, position -> {
            updateSchedule.run();
            updateConfirmation[0].run();
        });
        updateConfirmation[0].run();
        dialog.positive.setOnClickListener(view -> {
            String name = title.getText().toString().trim();
            if (name.isEmpty()) { title.setError("Enter a task name."); return; }
            boolean count = trackCount[0];
            Integer planned = count ? Integer.valueOf(0) : duration(minutes);
            if (planned == null) return;
            int schedule = oneOccurrence ? source.frequency :
                frequency.getSelectedItemPosition() + (series ? WEEKLY : 0);
            if (!oneOccurrence && (schedule == THIS_WEEK || schedule == WEEKLY) && chosenDays[0] == 0) {
                toast("Choose at least one day.");
                return;
            }

            Rule rule = new Rule();
            if (oneOccurrence) {
                rule.id = source.id;
                rule.seriesId = source.seriesId;
            }
            rule.title = name;
            rule.note = note.getText().toString().trim();
            rule.count = count;
            rule.minutes = planned;
            rule.start = day[0];
            rule.frequency = schedule;
            rule.weekdays = chosenDays[0];
            rule.clock = timed.isChecked() ? time[0] : -1;
            rule.reminder = timed.isChecked() ? OFFSETS[reminder.getSelectedItemPosition()] : -1;

            if (oneOccurrence) {
                Task updated = new Task(rule, occurrence.date);
                updated.completed = occurrence.completed;
                updated.actual = occurrence.actual;
                store.record(updated);
            } else if (schedule == THIS_WEEK) {
                List<Rule> changes = new ArrayList<>();
                LocalDate start = monday(date);
                for (int i = 0; i < 7; i++) {
                    if ((chosenDays[0] & (1 << i)) == 0) continue;
                    Rule copy = new Rule();
                    copy.title = rule.title;
                    copy.note = rule.note;
                    copy.count = rule.count;
                    copy.minutes = rule.minutes;
                    copy.clock = rule.clock;
                    copy.reminder = rule.reminder;
                    copy.start = start.plusDays(i);
                    changes.add(copy);
                }
                store.saveRules(changes);
                showWeek = true;
                if (page == PLAN) selected = changes.get(0).start;
                if (page == CALENDAR) calendarDate = changes.get(0).start;
            } else if (series) {
                store.replaceRule(source, rule, LocalDate.now());
            } else {
                store.saveRules(java.util.Collections.singletonList(rule));
                if (page == PLAN) selected = rule.start;
                if (page == CALENDAR) calendarDate = rule.start;
            }
            dialog.dismiss();
            changed();
            offerNotifications(rule);
        });
    }

    private void offerNotifications(Rule rule) {
        if (Build.VERSION.SDK_INT < 33 || rule.reminder < 0 || rule.clock < 0 || Reminders.permitted(this) ||
            store.prefs.getBoolean("notificationPromptShown", false)) return;
        if (checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) ==
            android.content.pm.PackageManager.PERMISSION_GRANTED) return;
        store.prefs.edit().putBoolean("notificationPromptShown", true).apply();
        requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 12);
    }

    private void selectDays(List<Button> controls, int[] chosen, int mask) {
        chosen[0] = mask;
        for (int i = 0; i < controls.size(); i++) style(controls.get(i), (mask & (1 << i)) != 0);
    }

    private void repeatingPlans() {
        LinearLayout panel = column();
        panel.addView(grabber());
        LinearLayout header = row();
        header.setPadding(dp(20), dp(4), dp(20), dp(12));
        header.setGravity(Gravity.CENTER_VERTICAL);
        header.addView(serif("Repeating plans", 28), new LinearLayout.LayoutParams(0, -2, 1));
        Dialog[] window = new Dialog[1];
        header.addView(button("Done", false, () -> window[0].dismiss()));
        panel.addView(header);
        LinearLayout body = dialogFields();
        panel.addView(scrolling(body), new LinearLayout.LayoutParams(-1, 0, 1));

        LinearLayout plans = column();
        plans.setBackground(stroked(paper, border, 16));
        for (Rule rule : store.rules()) {
            if (rule.frequency < WEEKLY || rule.end != null) continue;
            if (plans.getChildCount() > 0) divider(plans, 12);
            LinearLayout entry = row();
            entry.setGravity(Gravity.CENTER_VERTICAL);
            entry.setPadding(dp(12), dp(6), dp(8), dp(6));
            LinearLayout details = column();
            details.addView(semibold(rule.title, 17, ink));
            gap(details, 5);
            details.addView(text(FREQUENCIES[rule.frequency] + " · " + repeatLabel(rule), 12, muted));
            entry.addView(details, new LinearLayout.LayoutParams(0, -2, 1));
            View more = iconButton(Shape.MORE, "Actions for " + rule.title, () -> {});
            more.setOnClickListener(anchor -> {
                android.widget.PopupMenu menu = new android.widget.PopupMenu(dialogContext(), anchor);
                menu.getMenu().add("Edit plan").setOnMenuItemClickListener(item -> {
                    window[0].dismiss();
                    editor(rule, null, rule.start);
                    return true;
                });
                menu.getMenu().add("End repeat").setOnMenuItemClickListener(item -> {
                    ask("End repeating plan?", "Upcoming unfinished tasks in this plan will be removed. " +
                        "Completed tasks stay in your stats.", "End repeat", () -> {
                        store.removeRule(rule, LocalDate.now());
                        window[0].dismiss();
                        changed();
                        repeatingPlans();
                    });
                    return true;
                });
                menu.show();
            });
            entry.addView(more, new LinearLayout.LayoutParams(dp(44), dp(44)));
            plans.addView(entry);
        }
        if (plans.getChildCount() == 0) empty(body, Shape.REPEAT, "No repeating plans",
            "Choose Every week, Every month or Every year when adding a task.");
        else body.addView(plans);
        window[0] = bottomSheet(panel, true);
    }

    private String repeatLabel(Rule rule) {
        if (rule.frequency == MONTHLY) return "Day " + rule.start.getDayOfMonth() + " of each month";
        if (rule.frequency == YEARLY) return DateTimeFormatter.ofPattern("d MMMM", Locale.ENGLISH).format(rule.start);
        List<String> days = new ArrayList<>();
        for (int i = 0; i < DAYS.length; i++) if ((rule.weekdays & (1 << i)) != 0) days.add(DAYS[i]);
        return String.join(", ", days);
    }

    private void welcome(LinearLayout body, String name) {
        body.addView(iconTile(Shape.CALENDAR_DONE, 72, 32, 22));
        gap(body, 22);
        body.addView(serif("Welcome", 34));
        gap(body, 8);
        boolean loggedOut = !name.isEmpty();
        body.addView(text(loggedOut ? "Continue to your local planner." : "What should we call you?", 15, muted));
        gap(body, 22);
        if (loggedOut) {
            body.addView(avatar(name, 58), new LinearLayout.LayoutParams(dp(58), dp(58)));
            gap(body, 22);
            body.addView(button("Continue as " + name, true, () -> {
                store.prefs.edit().putBoolean("loggedOut", false).apply();
                render(true);
            }), new LinearLayout.LayoutParams(-1, dp(44)));
            return;
        }
        EditText input = nameInput(welcomeName);
        identity(body, "", input, false);
        gap(body, 22);
        TextView next = button("Continue", true, () -> {
            if (saveName(input)) {
                android.view.inputmethod.InputMethodManager keyboard = getSystemService(android.view.inputmethod.InputMethodManager.class);
                keyboard.hideSoftInputFromWindow(input.getWindowToken(), 0);
                welcomeName = "";
                render(true);
            }
        });
        next.setEnabled(!welcomeName.trim().isEmpty());
        next.setAlpha(next.isEnabled() ? 1 : .46f);
        input.addTextChangedListener(new android.text.TextWatcher() {
            @Override public void beforeTextChanged(CharSequence value, int start, int count, int after) {}
            @Override public void onTextChanged(CharSequence value, int start, int before, int count) {
                welcomeName = value.toString();
                next.setEnabled(!welcomeName.trim().isEmpty());
                next.setAlpha(next.isEnabled() ? 1 : .46f);
            }
            @Override public void afterTextChanged(android.text.Editable value) {}
        });
        body.addView(next, new LinearLayout.LayoutParams(-1, dp(44)));
    }

    private void identity(LinearLayout body, String name, EditText input, boolean existingProfile) {
        LinearLayout line = row();
        line.setGravity(Gravity.CENTER_VERTICAL);
        line.addView(avatar(name, 58), new LinearLayout.LayoutParams(dp(58), dp(58)));
        LinearLayout photoControls = column();
        photoControls.setPadding(dp(13), 0, 0, 0);
        photoControls.addView(action(avatarFile().isFile() ? "Change photo" : "Add photo", Shape.PHOTO, false, () -> {
            if (existingProfile && !saveName(input)) return;
            Intent picker = new Intent(Intent.ACTION_OPEN_DOCUMENT).setType("image/*").addCategory(Intent.CATEGORY_OPENABLE);
            startActivityForResult(picker, 11);
        }));
        if (avatarFile().isFile()) {
            TextView remove = button("Remove photo", false, () -> {
                if (existingProfile && !saveName(input)) return;
                if (!avatarFile().delete()) return;
                if (existingProfile) reopenProfile();
                else render(false);
            });
            remove.setTextSize(12);
            remove.setBackground(ripple(Color.TRANSPARENT, 8));
            photoControls.addView(remove);
        }
        line.addView(photoControls);
        body.addView(line);
        gap(body, 12);
        body.addView(input, new LinearLayout.LayoutParams(-1, -2));
    }

    private View avatar(String name, int size) {
        FrameLayout frame = new FrameLayout(this);
        frame.setBackground(stroked(soft, border, size / 2));
        frame.setClipToOutline(true);
        frame.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS);
        Bitmap photo = BitmapFactory.decodeFile(avatarFile().getPath());
        if (photo != null) {
            ImageView image = new ImageView(this);
            image.setImageBitmap(photo);
            image.setScaleType(ImageView.ScaleType.CENTER_CROP);
            frame.addView(image, new FrameLayout.LayoutParams(-1, -1));
        } else if (name.isEmpty()) {
            int pixels = Math.round(size * .35f);
            frame.addView(iconView(Shape.PERSON, accentText, pixels),
                new FrameLayout.LayoutParams(dp(pixels), dp(pixels), Gravity.CENTER));
        } else {
            TextView text = semibold(initials(name), Math.round(size * .32f), accentText);
            text.setGravity(Gravity.CENTER);
            frame.addView(text, new FrameLayout.LayoutParams(-1, -1));
        }
        return frame;
    }

    private EditText nameInput(String name) {
        return field("Name or nickname", name, InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_CAP_WORDS, 50);
    }

    private void settings(String name) {
        LinearLayout panel = column();
        panel.addView(grabber());
        LinearLayout headline = row();
        headline.setBackgroundColor(paper);
        headline.setGravity(Gravity.CENTER_VERTICAL);
        headline.setPadding(dp(20), dp(7), dp(20), dp(12));
        headline.addView(serif("Profile & Settings", 22), new LinearLayout.LayoutParams(0, -2, 1));
        EditText input = nameInput(name);
        headline.addView(button("Done", true, () -> {
            if (saveName(input)) {
                profileSheet.dismiss();
                render(true);
            }
        }));
        panel.addView(headline);
        divider(panel, 0);
        LinearLayout body = column();
        body.setPadding(dp(18), dp(18), dp(18), dp(18));
        panel.addView(scrolling(body), new LinearLayout.LayoutParams(-1, 0, 1));

        LinearLayout identity = section(body, "Profile");
        identity(identity, name, input, true);
        gap(body, 16);
        LinearLayout appearance = section(body, "Appearance");
        LinearLayout modes = row();
        modes.setPadding(dp(3), dp(3), dp(3), dp(3));
        modes.setBackground(rounded(soft, 9));
        String[] names = {"System", "Light", "Dark"};
        int current = store.prefs.getInt("appearance", 0);
        for (int i = 0; i < names.length; i++) {
            int mode = i;
            TextView label = segment(names[i], current == mode, () -> {
                if (current == mode || !saveName(input)) return;
                store.prefs.edit().putInt("appearance", mode).apply();
                reopenProfile();
            });
            modes.addView(label, new LinearLayout.LayoutParams(0, dp(31), 1));
        }
        appearance.addView(modes);
        gap(appearance, 16);
        divider(appearance, 0);
        gap(appearance, 16);
        appearance.addView(semibold("Accent color", 15, ink));
        gap(appearance, 10);
        LinearLayout themes = row();
        int selected = store.prefs.getInt("theme", 0);
        for (int i = 0; i < COLORS.length; i++) {
            int theme = i;
            LinearLayout palette = column();
            palette.setGravity(Gravity.CENTER);
            FrameLayout outline = new FrameLayout(this);
            if (theme == selected) outline.setBackground(stroked(Color.TRANSPARENT, accentText, 22));
            View swatch = new View(this);
            swatch.setBackground(rounded(COLORS[theme], 18));
            outline.addView(swatch, new FrameLayout.LayoutParams(dp(35), dp(35), Gravity.CENTER));
            if (theme == selected) {
                outline.addView(iconView(Shape.DONE, Color.WHITE, 18),
                    new FrameLayout.LayoutParams(dp(18), dp(18), Gravity.CENTER));
            }
            palette.addView(outline, new LinearLayout.LayoutParams(dp(42), dp(42)));
            gap(palette, 5);
            palette.addView(text(THEMES[i], 11, ink));
            palette.setContentDescription(THEMES[i]);
            palette.setSelected(theme == selected);
            palette.setOnClickListener(view -> {
                if (!saveName(input)) return;
                store.prefs.edit().putInt("theme", theme).apply();
                reopenProfile();
            });
            themes.addView(palette, new LinearLayout.LayoutParams(0, -2, 1));
        }
        appearance.addView(themes);
        gap(appearance, 16);
        LinearLayout custom = row();
        custom.setGravity(Gravity.CENTER_VERTICAL);
        custom.addView(text("Custom color", 15, ink), new LinearLayout.LayoutParams(0, -2, 1));
        View sample = new View(this);
        sample.setBackground(stroked(store.prefs.getInt("custom", 0xFF6859C8), border, 16));
        custom.addView(sample, new LinearLayout.LayoutParams(dp(30), dp(30)));
        custom.setMinimumHeight(dp(36));
        custom.setOnClickListener(view -> { if (saveName(input)) customColor(this::reopenProfile); });
        appearance.addView(custom);

        gap(body, 16);
        LinearLayout launcher = section(body, "App icon");
        int currentIcon = store.prefs.getInt("icon", 0);
        launcher.addView(semibold(currentIcon == 0 ? "Forest (default)" : THEMES[currentIcon], 15, ink));
        gap(launcher, 8);
        launcher.addView(text("Change the Home Screen icon whenever you like.", 12, muted));
        gap(launcher, 8);
        LinearLayout icons = row();
        TextView use = button("Use theme icon", false, () -> setLauncherIcon(selected));
        use.setEnabled(selected < COLORS.length && selected != currentIcon);
        use.setAlpha(use.isEnabled() ? 1 : .46f);
        icons.addView(use);
        TextView reset = button("Use default icon", false, () -> setLauncherIcon(0));
        reset.setEnabled(currentIcon != 0);
        reset.setAlpha(reset.isEnabled() ? 1 : .46f);
        LinearLayout.LayoutParams resetSize = new LinearLayout.LayoutParams(-2, -2);
        resetSize.leftMargin = dp(8);
        icons.addView(reset, resetSize);
        launcher.addView(icons);

        gap(body, 16);
        LinearLayout reminders = section(body, "Reminders");
        if (Reminders.permitted(this)) {
            reminders.addView(text("Notifications enabled", 14, muted));
        } else {
            reminders.addView(button("Enable notifications", false, () -> {
                if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)
                    != android.content.pm.PackageManager.PERMISSION_GRANTED) {
                    requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 12);
                } else {
                    startActivity(new Intent(android.provider.Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                        .putExtra(android.provider.Settings.EXTRA_APP_PACKAGE, getPackageName()));
                }
            }));
        }
        gap(body, 16);
        body.addView(button("Log Out", false, () -> ask("Log out of this profile?",
            "Your plans and statistics will stay on this device.", "Log Out", () -> {
                profileSheet.dismiss();
                store.prefs.edit().putBoolean("loggedOut", true).apply();
                page = PLAN;
                render(true);
            })), new LinearLayout.LayoutParams(-2, dp(44)));
        profileSheet = bottomSheet(panel, true);
    }

    private void setLauncherIcon(int theme) {
        int previous = store.prefs.getInt("icon", 0);
        if (theme == previous) return;
        android.content.pm.PackageManager packages = getPackageManager();
        android.content.ComponentName original = launcherComponent(previous);
        android.content.ComponentName replacement = launcherComponent(theme);
        int enable = android.content.pm.PackageManager.COMPONENT_ENABLED_STATE_ENABLED;
        int disable = android.content.pm.PackageManager.COMPONENT_ENABLED_STATE_DISABLED;
        int keep = android.content.pm.PackageManager.DONT_KILL_APP;
        try {
            if (Build.VERSION.SDK_INT >= 33) {
                packages.setComponentEnabledSettings(java.util.Arrays.asList(
                    new android.content.pm.PackageManager.ComponentEnabledSetting(replacement, enable, keep),
                    new android.content.pm.PackageManager.ComponentEnabledSetting(original, disable, keep)));
            } else {
                packages.setComponentEnabledSetting(replacement, enable, keep);
                packages.setComponentEnabledSetting(original, disable, keep);
            }
            store.prefs.edit().putInt("icon", theme).apply();
            reopenProfile();
        } catch (IllegalArgumentException | SecurityException ex) {
            toast("Couldn’t change the app icon.");
        }
    }

    private android.content.ComponentName launcherComponent(int theme) {
        return theme == 0 ? new android.content.ComponentName(this, MainActivity.class) :
            new android.content.ComponentName(this, getPackageName() + ".Launcher" + THEMES[theme]);
    }

    private void reopenProfile() {
        if (profileSheet != null) profileSheet.dismiss();
        render(false);
        settings(store.prefs.getString("name", ""));
    }

    private LinearLayout section(LinearLayout parent, String title) {
        LinearLayout card = column();
        card.setBackground(stroked(paper, border, 16));
        card.setPadding(dp(16), dp(16), dp(16), dp(16));
        card.addView(semibold(title, 17, ink));
        gap(card, 13);
        parent.addView(card, new LinearLayout.LayoutParams(-1, -2));
        return card;
    }

    private void customColor(Runnable done) {
        LinearLayout fields = dialogFields();
        fields.addView(text("Enter a hex color, e.g. #3977C4.", 14, muted));
        EditText color = field("Hex color", String.format(Locale.ROOT, "#%06X",
            store.prefs.getInt("custom", COLORS[0]) & 0xFFFFFF), InputType.TYPE_CLASS_TEXT, 7);
        fields.addView(color);
        AlertDialog dialog = dialog("Custom color", fields, "Save");
        dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(view -> {
            String value = color.getText().toString().trim();
            if (!value.matches("#?[0-9a-fA-F]{6}")) { color.setError("Enter six hex digits."); return; }
            int rgb = Color.parseColor(value.startsWith("#") ? value : "#" + value);
            store.prefs.edit().putInt("custom", rgb).putInt("theme", 5).apply();
            dialog.dismiss();
            done.run();
        });
        dialog.setOnCancelListener(ignored -> done.run());
        dialog.getButton(AlertDialog.BUTTON_NEGATIVE).setOnClickListener(view -> {
            dialog.dismiss(); done.run();
        });
    }

    private boolean saveName(EditText input) {
        String name = input.getText().toString().trim();
        if (name.isEmpty()) { input.setError("Enter a name."); return false; }
        store.prefs.edit().putString("name", name).apply();
        return true;
    }

    @Override public void onRequestPermissionsResult(int request, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(request, permissions, results);
        if (request == 12) {
            Reminders.schedule(this);
            if (profileSheet != null && profileSheet.isShowing()) reopenProfile();
        }
    }

    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (request != 11 || result != RESULT_OK || data == null || data.getData() == null) return;
        File temporary = new File(getFilesDir(), "avatar-temp.jpg");
        try {
            BitmapFactory.Options options = new BitmapFactory.Options();
            options.inJustDecodeBounds = true;
            try (InputStream stream = getContentResolver().openInputStream(data.getData())) {
                BitmapFactory.decodeStream(stream, null, options);
            }
            options.inSampleSize = 1;
            while (Math.max(options.outWidth, options.outHeight) / options.inSampleSize > 720) {
                options.inSampleSize *= 2;
            }
            options.inJustDecodeBounds = false;
            Bitmap photo;
            if (Build.VERSION.SDK_INT >= 28) {
                android.graphics.ImageDecoder.Source source = android.graphics.ImageDecoder.createSource(
                    getContentResolver(), data.getData());
                photo = android.graphics.ImageDecoder.decodeBitmap(source, (decoder, info, ignored) -> {
                    int width = info.getSize().getWidth(), height = info.getSize().getHeight();
                    float scale = Math.min(1f, 360f / Math.max(width, height));
                    decoder.setTargetSize(Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale)));
                });
            } else {
                try (InputStream stream = getContentResolver().openInputStream(data.getData())) {
                    photo = BitmapFactory.decodeStream(stream, null, options);
                }
            }
            if (photo == null) throw new java.io.IOException("Invalid image");
            try (FileOutputStream output = new FileOutputStream(temporary)) {
                if (!photo.compress(Bitmap.CompressFormat.JPEG, 86, output)) throw new java.io.IOException("Image write failed");
            }
            if (!temporary.renameTo(avatarFile())) throw new java.io.IOException("Could not save avatar");
            if (profileSheet != null && profileSheet.isShowing()) reopenProfile();
            else render(false);
        } catch (java.io.IOException | SecurityException exception) {
            temporary.delete();
            toast("Couldn’t load the photo. Choose another image.");
        }
    }

    private void changed() {
        Reminders.schedule(this);
        refresh(false);
    }

    private File avatarFile() {
        return new File(getFilesDir(), "avatar.jpg");
    }

    private Integer duration(EditText input) {
        String value = input.getText().toString().trim();
        if (value.isEmpty()) return 0;
        try {
            int minutes = Integer.parseInt(value);
            if (minutes >= 0 && minutes <= 1440) return minutes;
        } catch (NumberFormatException ignored) {}
        input.setError("Enter 0–1,440 minutes.");
        return null;
    }

    private void ask(String title, String message, String action, Runnable confirmed) {
        builder().setTitle(title).setMessage(message).setNegativeButton("Cancel", null)
            .setPositiveButton(action, (dialog, which) -> confirmed.run()).show();
    }

    private android.content.Context dialogContext() {
        return new android.view.ContextThemeWrapper(this,
            dark ? android.R.style.Theme_Material : android.R.style.Theme_Material_Light);
    }

    private AlertDialog.Builder builder() {
        return new AlertDialog.Builder(dialogContext());
    }

    private AlertDialog dialog(String title, LinearLayout fields, String action) {
        AlertDialog dialog = builder().setTitle(title).setView(scrolling(fields))
            .setNegativeButton("Cancel", null).setPositiveButton(action, null).create();
        dialog.show();
        if (dialog.getWindow() != null) dialog.getWindow().setSoftInputMode(
            android.view.WindowManager.LayoutParams.SOFT_INPUT_STATE_ALWAYS_HIDDEN);
        return dialog;
    }

    private ScrollView scrolling(LinearLayout fields) {
        ScrollView scroll = new ScrollView(dialogContext());
        scroll.addView(fields);
        return scroll;
    }

    private LinearLayout dialogFields() {
        LinearLayout fields = column();
        fields.setPadding(dp(21), dp(4), dp(21), dp(4));
        fields.setFocusableInTouchMode(true);
        return fields;
    }

    private void addField(LinearLayout parent, String title, View control) {
        parent.addView(semibold(title, 15, ink));
        gap(parent, 6);
        if (control instanceof EditText || control instanceof Spinner) control.setContentDescription(title);
        parent.addView(control);
    }

    private EditText field(String hint, String value, int type, int limit) {
        EditText field = new EditText(dialogContext());
        field.setTextColor(ink);
        field.setHintTextColor(muted);
        field.setTextSize(16);
        field.setBackground(stroked(background, border, 10));
        field.setPadding(dp(12), dp(12), dp(12), dp(12));
        field.setMinimumHeight(dp(44));
        field.setInputType(type);
        field.setSingleLine((type & InputType.TYPE_TEXT_FLAG_MULTI_LINE) == 0);
        field.setFilters(new InputFilter[]{new InputFilter.LengthFilter(limit)});
        field.setHint(hint);
        field.setText(value);
        return field;
    }

    private Spinner spinner(String[] options, int selected) {
        Spinner spinner = new Spinner(dialogContext());
        ArrayAdapter<String> adapter = new ArrayAdapter<>(dialogContext(), android.R.layout.simple_spinner_item, options);
        adapter.setDropDownViewResource(android.R.layout.simple_spinner_dropdown_item);
        spinner.setAdapter(adapter);
        spinner.setSelection(selected);
        spinner.setMinimumHeight(dp(48));
        return spinner;
    }

    private void selection(Spinner spinner, java.util.function.IntConsumer action) {
        spinner.setOnItemSelectedListener(new AdapterView.OnItemSelectedListener() {
            @Override public void onItemSelected(AdapterView<?> parent, View view, int position, long id) {
                action.accept(position);
            }
            @Override public void onNothingSelected(AdapterView<?> parent) {}
        });
    }

    private LinearLayout column() {
        LinearLayout layout = new LinearLayout(this);
        layout.setOrientation(LinearLayout.VERTICAL);
        return layout;
    }

    private LinearLayout row() {
        LinearLayout layout = new LinearLayout(this);
        layout.setOrientation(LinearLayout.HORIZONTAL);
        return layout;
    }

    private void weighted(LinearLayout row, View view) {
        LinearLayout.LayoutParams size = new LinearLayout.LayoutParams(0, -2, 1);
        size.setMargins(dp(2), 0, dp(2), 0);
        row.addView(view, size);
    }

    private TextView serif(String value, int size) {
        TextView label = text(value, size, ink);
        label.setTypeface(Typeface.create("serif", Typeface.BOLD));
        if (Build.VERSION.SDK_INT >= 28) label.setAccessibilityHeading(true);
        return label;
    }

    private TextView semibold(String value, int size, int color) {
        TextView label = text(value, size, color);
        label.setTypeface(Typeface.create("sans-serif-medium", Typeface.NORMAL));
        return label;
    }

    private TextView text(String value, int size, int color) {
        TextView label = new TextView(this);
        label.setText(value);
        label.setTextSize(size);
        label.setTextColor(color);
        label.setIncludeFontPadding(false);
        return label;
    }

    private Button button(String title, boolean primary, Runnable action) {
        Button button = new Button(this);
        button.setText(title);
        button.setTypeface(Typeface.create("sans-serif-medium", Typeface.NORMAL));
        button.setTextSize(15);
        button.setAllCaps(false);
        button.setIncludeFontPadding(false);
        button.setMinWidth(0);
        button.setMinimumWidth(0);
        button.setMinHeight(dp(44));
        button.setMinimumHeight(dp(44));
        button.setPadding(dp(12), 0, dp(12), 0);
        button.setStateListAnimator(null);
        button.setOnClickListener(view -> action.run());
        style(button, primary);
        return button;
    }

    private TextView action(String title, Shape shape, boolean primary, Runnable pressed) {
        Button button = button(title, primary, pressed);
        if (shape != null) {
            SpannableString label = new SpannableString("  " + title);
            label.setSpan(new ImageSpan(glyph(shape, primary ? Color.WHITE : accentText, 16),
                ImageSpan.ALIGN_BASELINE), 0, 1, android.text.Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
            button.setText(label);
        }
        return button;
    }

    private TextView segment(String title, boolean selected, Runnable pressed) {
        TextView label = semibold(title, 13, ink);
        label.setGravity(Gravity.CENTER);
        styleSegment(label, selected);
        label.setOnClickListener(view -> pressed.run());
        return label;
    }

    private void styleSegment(TextView label, boolean selected) {
        label.setBackground(selected ? stroked(paper, border, 7) : ripple(Color.TRANSPARENT, 7));
        label.setSelected(selected);
    }

    private void style(Button button, boolean primary) {
        button.setTextColor(primary ? Color.WHITE : accentText);
        button.setBackground(primary ? ripple(accent, 10) : outlinedRipple(paper, border, 10));
    }

    private View iconButton(Shape shape, String label, Runnable action) {
        FrameLayout view = new FrameLayout(this);
        view.setContentDescription(label);
        view.setBackground(ripple(Color.TRANSPARENT, 10));
        view.setOnClickListener(clicked -> action.run());
        view.addView(iconView(shape, accentText, 17),
            new FrameLayout.LayoutParams(dp(17), dp(17), Gravity.CENTER));
        return view;
    }

    private View iconTile(Shape shape, int size, int iconSize, int radius) {
        FrameLayout view = new FrameLayout(this);
        if (radius > 0) view.setBackground(rounded(soft, radius));
        view.addView(iconView(shape, accentText, iconSize),
            new FrameLayout.LayoutParams(dp(iconSize), dp(iconSize), Gravity.CENTER));
        view.setLayoutParams(new LinearLayout.LayoutParams(dp(size), dp(size)));
        return view;
    }

    private ImageView iconView(Shape shape, int color, int size) {
        ImageView image = new ImageView(this);
        image.setImageDrawable(glyph(shape, color, size));
        image.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO);
        return image;
    }

    private PlannerIcon glyph(Shape shape, int color, int size) {
        PlannerIcon icon = new PlannerIcon(shape, color, dp(size));
        icon.setBounds(0, 0, dp(size), dp(size));
        return icon;
    }

    private GradientDrawable rounded(int fill, int radius) {
        GradientDrawable shape = new GradientDrawable();
        shape.setColor(fill);
        shape.setCornerRadius(dp(radius));
        return shape;
    }

    private GradientDrawable stroked(int fill, int line, int radius) {
        GradientDrawable shape = rounded(fill, radius);
        shape.setStroke(Math.max(1, dp(1)), line);
        return shape;
    }

    private RippleDrawable ripple(int fill, int radius) {
        return outlinedRipple(fill, Color.TRANSPARENT, radius);
    }

    private RippleDrawable outlinedRipple(int fill, int line, int radius) {
        int touch = dark ? 0x24FFFFFF : 0x20000000;
        return new RippleDrawable(android.content.res.ColorStateList.valueOf(touch), stroked(fill, line, radius),
            rounded(Color.WHITE, radius));
    }

    private void divider(LinearLayout parent, int margin) {
        View line = new View(this);
        line.setBackgroundColor(border);
        LinearLayout.LayoutParams size = new LinearLayout.LayoutParams(-1, Math.max(1, dp(1)));
        size.setMargins(dp(margin), 0, dp(margin), 0);
        parent.addView(line, size);
    }

    private View grabber() {
        FrameLayout row = new FrameLayout(this);
        View grip = new View(this);
        grip.setBackground(rounded(border, 3));
        row.addView(grip, new FrameLayout.LayoutParams(dp(34), dp(4), Gravity.CENTER));
        row.setLayoutParams(new LinearLayout.LayoutParams(-1, dp(20)));
        return row;
    }

    private Dialog bottomSheet(LinearLayout panel, boolean tall) {
        Dialog sheet = new Dialog(dialogContext());
        sheet.requestWindowFeature(android.view.Window.FEATURE_NO_TITLE);
        GradientDrawable surface = rounded(background, 0);
        float radius = dp(24);
        surface.setCornerRadii(new float[]{radius, radius, radius, radius, 0, 0, 0, 0});
        panel.setBackground(surface);
        panel.setClipToOutline(true);
        sheet.setContentView(panel);
        android.view.Window window = sheet.getWindow();
        window.setBackgroundDrawableResource(android.R.color.transparent);
        window.setNavigationBarColor(background);
        window.setGravity(Gravity.BOTTOM);
        window.setSoftInputMode(android.view.WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE |
            android.view.WindowManager.LayoutParams.SOFT_INPUT_STATE_ALWAYS_HIDDEN);
        if (ValueAnimator.areAnimatorsEnabled()) window.setWindowAnimations(R.style.PlannerSheetMotion);
        sheet.show();
        int usableHeight = getResources().getDisplayMetrics().heightPixels;
        window.setLayout(-1, tall ? Math.round(usableHeight * .92f) : -2);
        return sheet;
    }

    private final class EditorSheet {
        final Dialog dialog;
        final TextView positive;

        EditorSheet(String title, LinearLayout fields, String confirmation, boolean tall) {
            LinearLayout panel = column();
            panel.addView(grabber());
            TextView heading = serif(title, 28);
            heading.setPadding(dp(21), 0, dp(21), dp(14));
            panel.addView(heading);
            ScrollView form = scrolling(fields);
            panel.addView(form, tall ? new LinearLayout.LayoutParams(-1, 0, 1) :
                new LinearLayout.LayoutParams(-1, -2));
            gap(panel, 10);
            divider(panel, 21);
            LinearLayout footer = row();
            footer.setGravity(Gravity.END);
            footer.setPadding(dp(21), dp(12), dp(21), dp(16));
            footer.addView(button("Cancel", false, () -> dismiss()));
            LinearLayout.LayoutParams size = new LinearLayout.LayoutParams(-2, -2);
            size.leftMargin = dp(8);
            positive = button(confirmation, true, () -> {});
            footer.addView(positive, size);
            panel.addView(footer);
            dialog = bottomSheet(panel, tall);
        }

        void dismiss() { dialog.dismiss(); }
    }

    private void gap(LinearLayout parent, int size) {
        parent.addView(new View(this), new LinearLayout.LayoutParams(-1, dp(size)));
    }

    private int dp(int size) {
        return Math.round(size * getResources().getDisplayMetrics().density);
    }

    private void toast(String message) {
        Toast.makeText(this, message, Toast.LENGTH_SHORT).show();
    }

    static String clock(int minutes) {
        return LocalTime.of(minutes / 60, minutes % 60).toString();
    }

    private static String initials(String name) {
        StringBuilder result = new StringBuilder();
        for (String word : name.trim().split("\\s+", 3)) {
            if (word.isEmpty() || result.codePointCount(0, result.length()) >= 2) break;
            result.appendCodePoint(word.codePointAt(0));
        }
        return result.toString().toUpperCase(Locale.ROOT);
    }

    private static int mix(int first, int second, float fraction) {
        return Color.rgb(blend(Color.red(first), Color.red(second), fraction),
            blend(Color.green(first), Color.green(second), fraction),
            blend(Color.blue(first), Color.blue(second), fraction));
    }

    private static int blend(int first, int second, float fraction) {
        return Math.round(first + (second - first) * fraction);
    }

    private static double luminance(int color) {
        return .2126 * linear(Color.red(color)) + .7152 * linear(Color.green(color)) + .0722 * linear(Color.blue(color));
    }

    private static double linear(int component) {
        double value = component / 255.0;
        return value <= .04045 ? value / 12.92 : Math.pow((value + .055) / 1.055, 2.4);
    }
}
