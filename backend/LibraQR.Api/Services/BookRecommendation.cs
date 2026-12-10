using LibraQR.Api.Models;
using Microsoft.ML;

namespace LibraQR.Api.Services;

/// <summary>
/// Content-based book recommendation using ML.NET TF-IDF text featurization and cosine similarity.
/// </summary>
public static class BookRecommendation
{
    public sealed class BookText
    {
        public string Text { get; set; } = "";
    }

    public sealed class BookVector
    {
        [Microsoft.ML.Data.VectorType]
        public float[] Features { get; set; } = [];
    }

    public sealed record SuggestedBook(
        int Id,
        string Title,
        string Author,
        string Category,
        string? Description,
        int Available,
        double Score);

    public static List<SuggestedBook> Recommend(List<Book> books, List<int> likedBookIds, int limit = 5)
    {
        if (books.Count < 2 || likedBookIds.Count == 0) return [];

        var ml = new MLContext(seed: 1);
        var texts = books.Select(b => new BookText
        {
            // Repeat category to give topic similarity higher weight.
            Text = $"{b.Title} {b.Author} {b.Category} {b.Category} {b.Category} {b.Description ?? ""}"
        }).ToList();

        var data = ml.Data.LoadFromEnumerable(texts);
        var pipeline = ml.Transforms.Text.FeaturizeText("Features", nameof(BookText.Text));
        var model = pipeline.Fit(data);
        var transformed = model.Transform(data);
        var vectors = ml.Data.CreateEnumerable<BookVector>(transformed, reuseRowObject: false)
            .Select(row => row.Features)
            .ToList();

        var likedIndexes = books
            .Select((b, i) => new { b.Id, Index = i })
            .Where(x => likedBookIds.Contains(x.Id))
            .Select(x => x.Index)
            .ToList();
        if (likedIndexes.Count == 0 || vectors.Count == 0 || vectors[0].Length == 0) return [];

        var profile = new float[vectors[0].Length];
        foreach (int index in likedIndexes)
            for (int j = 0; j < profile.Length; j++)
                profile[j] += vectors[index][j] / likedIndexes.Count;

        return books
            .Select((b, i) => new { Book = b, Index = i })
            .Where(x => !likedBookIds.Contains(x.Book.Id))
            .Where(x => x.Book.Copies.Any(c => c.Status == CopyStatus.Available))
            .Select(x => new SuggestedBook(
                x.Book.Id,
                x.Book.Title,
                x.Book.Author,
                x.Book.Category,
                x.Book.Description,
                x.Book.Copies.Count(c => c.Status == CopyStatus.Available),
                Math.Round(Cosine(profile, vectors[x.Index]) * 100, 1)))
            .Where(x => x.Score > 0)
            .OrderByDescending(x => x.Score)
            .ThenBy(x => x.Title)
            .Take(Math.Clamp(limit, 1, 10))
            .ToList();
    }

    private static double Cosine(float[] a, float[] b)
    {
        double dot = 0, lengthA = 0, lengthB = 0;
        for (int i = 0; i < a.Length; i++)
        {
            dot += a[i] * b[i];
            lengthA += a[i] * a[i];
            lengthB += b[i] * b[i];
        }
        if (lengthA == 0 || lengthB == 0) return 0;
        return dot / (Math.Sqrt(lengthA) * Math.Sqrt(lengthB));
    }
}
