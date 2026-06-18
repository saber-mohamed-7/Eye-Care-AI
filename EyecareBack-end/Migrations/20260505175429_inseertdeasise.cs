using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

#pragma warning disable CA1814 // Prefer jagged arrays over multidimensional

namespace Eye_Care.api.Migrations
{
    /// <inheritdoc />
    public partial class inseertdeasise : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.InsertData(
                table: "diseases",
                columns: new[] { "Id", "Code", "Description", "Name" },
                values: new object[,]
                {
                    { 1, "GLC", "Glaucoma is a group of eye conditions that damage the optic nerve, often caused by abnormally high pressure in your eye. Prompt medical evaluation is required to monitor intraocular pressure and prevent vision loss.", "Glaucoma" },
                    { 2, "DR", "Diabetic Retinopathy is a diabetes complication that affects eyes by damaging the light-sensitive tissue at the back of the eye. Maintaining blood sugar levels and regular retinal screenings are essential.", "Diabetes" },
                    { 3, "CAT", "A cataract is a clouding of the normally clear lens of your eye. This condition typically progresses slowly and can eventually be treated with a simple surgical procedure to replace the lens and restore clarity.", "Cataract" },
                    { 4, "AMD", "Age-Related Macular Degeneration (AMD) affects the sharp, central vision needed for activities like reading. Nutritional supplements and a diet rich in leafy greens are often recommended for retinal protection.", "AMD" },
                    { 5, "HTN", "Hypertensive Retinopathy occurs when high blood pressure causes damage to the retinal blood vessels. Managing systemic blood pressure is the primary key to preventing further vascular damage in the eye.", "Hypertension" },
                    { 6, "MYP", "High Myopia (nearsightedness) can increase the risk of retinal detachment or tears. Regular eye exams are necessary to ensure the peripheral retina remains intact and to update corrective lens prescriptions.", "Myopia" },
                    { 7, "NRM", "The eye appears healthy with no visible signs of major retinal diseases in this scan. Continue maintaining healthy eye habits and schedule an annual comprehensive eye exam for ongoing monitoring.", "Normal" }
                });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DeleteData(
                table: "diseases",
                keyColumn: "Id",
                keyValue: 1);

            migrationBuilder.DeleteData(
                table: "diseases",
                keyColumn: "Id",
                keyValue: 2);

            migrationBuilder.DeleteData(
                table: "diseases",
                keyColumn: "Id",
                keyValue: 3);

            migrationBuilder.DeleteData(
                table: "diseases",
                keyColumn: "Id",
                keyValue: 4);

            migrationBuilder.DeleteData(
                table: "diseases",
                keyColumn: "Id",
                keyValue: 5);

            migrationBuilder.DeleteData(
                table: "diseases",
                keyColumn: "Id",
                keyValue: 6);

            migrationBuilder.DeleteData(
                table: "diseases",
                keyColumn: "Id",
                keyValue: 7);
        }
    }
}
