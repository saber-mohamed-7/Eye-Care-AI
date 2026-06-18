using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Eye_Care.api.Migrations
{
    /// <inheritdoc />
    public partial class UpdateDiagnosisModel : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<double>(
                name: "CataractProbability",
                table: "DiagnosisResults",
                type: "float",
                nullable: false,
                defaultValue: 0.0);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "CataractProbability",
                table: "DiagnosisResults");
        }
    }
}
