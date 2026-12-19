
import pandas as pd


def analyze_mining_data(dataframe):
    """Analyze geological and mining datasets."""

    results = {}

    # Basic dataset information
    results["total_records"] = len(dataframe)
    results["total_columns"] = len(dataframe.columns)

    # Missing values
    results["missing_values"] = dataframe.isnull().sum().to_dict()

    # Numerical statistics
    numerical_data = dataframe.select_dtypes(include="number")

    results["statistical_summary"] = (
        numerical_data.describe().to_dict()
    )

    # Coal thickness analysis
    if "Coal_Thickness_m" in dataframe.columns:
        thickness = dataframe["Coal_Thickness_m"].dropna()

        if not thickness.empty:
            results["average_coal_thickness"] = round(
                thickness.mean(), 2
            )
            results["maximum_coal_thickness"] = thickness.max()
            results["minimum_coal_thickness"] = thickness.min()
    
            # Identify borehole with maximum coal thickness
            if "Borehole_ID" in dataframe.columns:
                max_index = dataframe["Coal_Thickness_m"].idxmax()

                results["thickest_coal_borehole"] = (
                    dataframe.loc[max_index, "Borehole_ID"]
                )

                results["thickest_coal_location"] = (
                    dataframe.loc[max_index, "Location"]
                )
        
    # Data quality validation
    results["data_quality"] = {}

    for column in dataframe.columns:
        missing = int(dataframe[column].isnull().sum())

        if missing > 0:
            results["data_quality"][column] = (
                f"{missing} missing values found"
            )
        else:
            results["data_quality"][column] = "Complete"
    # Zone-wise coal thickness analysis
    if "Location" in dataframe.columns and "Coal_Thickness_m" in dataframe.columns:

        zone_analysis = dataframe.groupby("Location")["Coal_Thickness_m"].mean().round(2)

        results["average_coal_thickness_by_location"] = zone_analysis.to_dict()

        if not zone_analysis.empty:
            results["location_with_highest_average_thickness"] = zone_analysis.idxmax()
    # Coal thickness anomaly detection
    if "Coal_Thickness_m" in dataframe.columns:

        thickness = dataframe["Coal_Thickness_m"].dropna()

        if len(thickness) >= 4:
            q1 = thickness.quantile(0.25)
            q3 = thickness.quantile(0.75)
            iqr = q3 - q1

            lower_limit = q1 - (1.5 * iqr)
            upper_limit = q3 + (1.5 * iqr)

            anomalies = dataframe[
                (dataframe["Coal_Thickness_m"] < lower_limit) |
                (dataframe["Coal_Thickness_m"] > upper_limit)
            ]

            results["coal_thickness_anomalies"] = anomalies[
                ["Borehole_ID", "Coal_Thickness_m"]
            ].to_dict("records")
                   
    return results
