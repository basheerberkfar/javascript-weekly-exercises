# Week 5 reflection

The repository only needs an ID to store a record. Keeping the quantity check in the inventory report lets the same repository work with other kinds of records.

The timing decorator had two details worth testing. Returning a promise directly inside the try block would run finally before the file read finished. Awaiting the method keeps the timer running through validation. Writing that duration to stderr also lets the JSON output go straight into another program.

For a larger inventory, I would try reading one product per line and updating the totals as each line arrives. Duplicate detection would still need a set of IDs.
