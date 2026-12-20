package local.hafta.planner;

import android.graphics.Canvas;
import android.graphics.ColorFilter;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.PixelFormat;
import android.graphics.Rect;
import android.graphics.drawable.Drawable;

final class PlannerIcon extends Drawable {
    enum Shape { PLAN, CALENDAR, STATS, ADD, LEFT, RIGHT, DOWN, REPEAT, PHOTO, PERSON, DONE, CIRCLE, MORE, BELL,
        CALENDAR_ADD, CALENDAR_DONE }
    private final Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Shape shape;
    private final int size;

    PlannerIcon(Shape shape, int color, int size) {
        this.shape = shape;
        this.size = size;
        paint.setColor(color);
        paint.setStrokeWidth(1.75f);
        paint.setStrokeCap(Paint.Cap.ROUND);
        paint.setStrokeJoin(Paint.Join.ROUND);
    }

    @Override public void draw(Canvas canvas) {
        Rect bounds = getBounds();
        canvas.save();
        canvas.translate(bounds.left, bounds.top);
        canvas.scale(bounds.width() / 24f, bounds.height() / 24f);
        paint.setStyle(Paint.Style.STROKE);
        switch (shape) {
            case PLAN:
                for (int y = 5; y <= 19; y += 7) {
                    canvas.drawCircle(5, y, 1.8f, paint);
                    line(canvas, 10, y, 21, y);
                }
                break;
            case CALENDAR:
            case CALENDAR_ADD:
            case CALENDAR_DONE:
                boolean badge = shape != Shape.CALENDAR;
                canvas.drawRoundRect(3, 5, badge ? 19 : 21, badge ? 20 : 21, 2, 2, paint);
                line(canvas, 3, 10, badge ? 19 : 21, 10);
                line(canvas, 8, 3, 8, 7);
                line(canvas, 15, 3, 15, 7);
                dot(canvas, 7, 14, .9f);
                dot(canvas, 11, 14, .9f);
                dot(canvas, 7, 17.5f, .9f);
                if (badge) {
                    canvas.drawCircle(18.5f, 18, 5, paint);
                    if (shape == Shape.CALENDAR_ADD) {
                        line(canvas, 18.5f, 15.4f, 18.5f, 20.6f);
                        line(canvas, 16, 18, 21, 18);
                    } else line(canvas, 16, 18, 18, 20, 21, 16);
                } else {
                    dot(canvas, 15, 14, .9f);
                    dot(canvas, 11, 17.5f, .9f);
                }
                break;
            case STATS:
                line(canvas, 3, 4, 3, 20, 22, 20);
                canvas.drawRoundRect(6, 13, 8.5f, 17, .5f, .5f, paint);
                canvas.drawRoundRect(12, 9, 14.5f, 17, .5f, .5f, paint);
                canvas.drawRoundRect(18, 5, 20.5f, 17, .5f, .5f, paint);
                break;
            case ADD:
                line(canvas, 5, 12, 19, 12);
                line(canvas, 12, 5, 12, 19);
                break;
            case LEFT: line(canvas, 15, 5, 8, 12, 15, 19); break;
            case RIGHT: line(canvas, 9, 5, 16, 12, 9, 19); break;
            case DOWN: line(canvas, 5, 9, 12, 16, 19, 9); break;
            case REPEAT:
                line(canvas, 3, 11, 3, 7, 19, 7, 16, 4);
                line(canvas, 19, 7, 16, 10);
                line(canvas, 21, 13, 21, 17, 5, 17, 8, 20);
                line(canvas, 5, 17, 8, 14);
                break;
            case PHOTO:
                canvas.drawRoundRect(3, 4, 21, 20, 2, 2, paint);
                dot(canvas, 8, 9, 1.5f);
                line(canvas, 4, 17, 8, 13, 12, 16, 16, 11, 20, 15);
                break;
            case PERSON:
                dot(canvas, 12, 7, 3.5f);
                paint.setStyle(Paint.Style.FILL);
                canvas.drawRoundRect(5, 12, 19, 21, 4.5f, 4.5f, paint);
                break;
            case DONE:
                canvas.drawCircle(12, 12, 9, paint);
                line(canvas, 7.5f, 12, 10.5f, 15, 16.5f, 8.5f);
                break;
            case CIRCLE: canvas.drawCircle(12, 12, 9, paint); break;
            case MORE:
                dot(canvas, 5, 12, 1.6f);
                dot(canvas, 12, 12, 1.6f);
                dot(canvas, 19, 12, 1.6f);
                break;
            case BELL:
                Path path = new Path();
                path.moveTo(5, 17);
                path.cubicTo(8, 14, 5, 6, 10, 5);
                path.quadTo(12, 2, 14, 5);
                path.cubicTo(19, 6, 16, 14, 19, 17);
                path.close();
                canvas.drawPath(path, paint);
                line(canvas, 10, 20, 14, 20);
                break;
        }
        canvas.restore();
    }

    private void line(Canvas canvas, float... points) {
        Path path = new Path();
        path.moveTo(points[0], points[1]);
        for (int index = 2; index < points.length; index += 2) path.lineTo(points[index], points[index + 1]);
        canvas.drawPath(path, paint);
    }

    private void dot(Canvas canvas, float x, float y, float radius) {
        paint.setStyle(Paint.Style.FILL);
        canvas.drawCircle(x, y, radius, paint);
        paint.setStyle(Paint.Style.STROKE);
    }

    @Override public int getIntrinsicWidth() { return size; }
    @Override public int getIntrinsicHeight() { return size; }
    @Override public void setAlpha(int alpha) { paint.setAlpha(alpha); }
    @Override public void setColorFilter(ColorFilter filter) { paint.setColorFilter(filter); }
    @Override public int getOpacity() { return PixelFormat.TRANSLUCENT; }
}
