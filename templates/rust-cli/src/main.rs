fn greeting() -> &'static str {
    "Hello from Flower"
}

fn main() {
    println!("{}", greeting());
}

#[cfg(test)]
mod tests {
    use super::greeting;

    #[test]
    fn greeting_is_stable() {
        assert_eq!(greeting(), "Hello from Flower");
    }
}
