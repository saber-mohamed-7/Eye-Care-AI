using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Eye_Care.api.Migrations
{
    /// <inheritdoc />
    public partial class AddFinalConfidence : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<double>(
                name: "FinalConfidence",
                table: "DiagnosisResults",
                type: "float",
                nullable: false,
                defaultValue: 0.0);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "FinalConfidence",
                table: "DiagnosisResults");
        }
    }
}
